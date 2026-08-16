import { NextRequest, NextResponse } from "next/server";

interface RecognizedRow {
  品项名称: string;
  单位: string;
  实发数量: string;
}

interface RecognizeResult {
  rows: RecognizedRow[];
  metadata?: Record<string, string>;
}

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM_PROMPT = `你是一个专业的单据识别助手。请仔细分析图片中的表格内容，提取所有数据行的"品项名称"、"单位"和"实发数量"三个字段。

要求：
1. 提取表格中所有有效数据行（跳过表头和小计行）
2. 只返回 JSON 格式数据，不要任何解释文字、不要 markdown 代码块标记
3. 如果某个字段为空，用空字符串 "" 表示
4. 如果图片中还有门店名称、订货日期、到货日期、收货人等信息，也一并提取到 metadata 中

返回格式必须严格为以下 JSON 结构：
{
  "rows": [
    {"品项名称": "xxx", "单位": "xxx", "实发数量": "xxx"}
  ],
  "metadata": {
    "门店": "xxx",
    "订货日期": "xxx",
    "到货日期": "xxx",
    "收货人": "xxx"
  }
}`;

/**
 * 模式一：自托管环境（Vercel 等），调用 Coze 官方开放 API
 * 需要环境变量 COZE_API_TOKEN（pat_ 开头）和 COZE_BOT_ID
 */
async function recognizeViaOfficialApi(
  imageBuffer: Buffer,
  mimeType: string,
): Promise<string> {
  const token = process.env.COZE_API_TOKEN;
  const botId = process.env.COZE_BOT_ID;

  if (!token || !botId) {
    throw new Error(
      "自托管环境需要配置 COZE_API_TOKEN 和 COZE_BOT_ID 环境变量",
    );
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };

  // 1. 上传图片获取 file_id
  const form = new FormData();
  const ext = mimeType.includes("png") ? "png" : "jpg";
  const bytes = new Uint8Array(imageBuffer);
  const blob = new Blob([bytes], { type: mimeType });
  form.append("file", blob, `receipt.${ext}`);

  const uploadRes = await fetch("https://api.coze.cn/v1/files/upload", {
    method: "POST",
    headers,
    body: form,
  });
  const uploadData = await uploadRes.json();
  if (!uploadRes.ok || uploadData.code !== 0 || !uploadData.data?.id) {
    throw new Error(
      `图片上传失败: ${uploadData.msg || uploadRes.statusText}`,
    );
  }
  const fileId: string = uploadData.data.id;

  // 2. 发起对话（非流式 + 保存历史，便于后续查询结果）
  const objectString = JSON.stringify([
    { type: "text", text: SYSTEM_PROMPT },
    { type: "image", file_id: fileId },
  ]);

  const chatRes = await fetch("https://api.coze.cn/v3/chat", {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      bot_id: botId,
      user_id: "image-to-excel-user",
      stream: false,
      auto_save_history: true,
      additional_messages: [
        {
          role: "user",
          content: objectString,
          content_type: "object_string",
        },
      ],
    }),
  });
  const chatData = await chatRes.json();
  if (!chatRes.ok || chatData.code !== 0) {
    throw new Error(`发起对话失败: ${chatData.msg || chatRes.statusText}`);
  }

  const chatId: string = chatData.data.id;
  const conversationId: string = chatData.data.conversation_id;

  // 3. 轮询对话状态
  let status = chatData.data.status;
  const maxAttempts = 60;
  let attempts = 0;
  while (
    (status === "created" || status === "in_progress") &&
    attempts < maxAttempts
  ) {
    await new Promise((r) => setTimeout(r, 1000));
    const retrieveRes = await fetch(
      `https://api.coze.cn/v3/chat/retrieve?chat_id=${chatId}&conversation_id=${conversationId}`,
      { headers },
    );
    const retrieveData = await retrieveRes.json();
    if (retrieveData.code !== 0) {
      throw new Error(`查询对话状态失败: ${retrieveData.msg}`);
    }
    status = retrieveData.data.status;
    attempts++;
  }

  if (status !== "completed") {
    throw new Error(`识别未完成，状态: ${status}`);
  }

  // 4. 获取消息列表，提取 answer
  const listRes = await fetch(
    `https://api.coze.cn/v3/chat/message/list?chat_id=${chatId}&conversation_id=${conversationId}`,
    { headers },
  );
  const listData = await listRes.json();
  if (listData.code !== 0) {
    throw new Error(`获取结果失败: ${listData.msg}`);
  }

  const answer = (listData.data as Array<{ type: string; content: string }>)
    .filter((m) => m.type === "answer")
    .map((m) => m.content)
    .join("")
    .trim();

  if (!answer) {
    throw new Error("模型未返回有效内容");
  }
  return answer;
}

/**
 * 模式二：Coze 沙箱环境，使用内置 SDK（无需配置任何密钥）
 */
async function recognizeViaSdk(
  imageBuffer: Buffer,
  mimeType: string,
): Promise<string> {
  const { LLMClient, Config, HeaderUtils } = await import(
    "coze-coding-dev-sdk"
  );
  const dataUri = `data:${mimeType};base64,${imageBuffer.toString("base64")}`;

  const config = new Config();
  const client = new LLMClient(config, HeaderUtils ? {} : undefined);

  const messages = [
    { role: "system" as const, content: SYSTEM_PROMPT },
    {
      role: "user" as const,
      content: [
        {
          type: "text" as const,
          text: "请识别这张单据图片中的表格数据，提取品项名称、单位、实发数量。",
        },
        {
          type: "image_url" as const,
          image_url: { url: dataUri, detail: "high" as const },
        },
      ],
    },
  ];

  const response = await client.invoke(messages, {
    model: "doubao-seed-2-0-pro-260215",
    temperature: 0.2,
  });
  return response.content.trim();
}

function parseResult(content: string): RecognizeResult {
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("无法解析返回的 JSON 数据");
  }
  const result = JSON.parse(jsonMatch[0]) as RecognizeResult;
  if (!result.rows || !Array.isArray(result.rows) || result.rows.length === 0) {
    throw new Error("未能识别到有效数据，请确保图片中包含表格内容");
  }
  return result;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const imageFile = formData.get("image") as File | null;

    if (!imageFile) {
      return NextResponse.json({ error: "请上传图片文件" }, { status: 400 });
    }

    const arrayBuffer = await imageFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = imageFile.type || "image/jpeg";

    // 自动选择模式：配置了 COZE_API_TOKEN 则用官方 API，否则用沙箱 SDK
    let rawContent: string;
    if (process.env.COZE_API_TOKEN && process.env.COZE_BOT_ID) {
      rawContent = await recognizeViaOfficialApi(buffer, mimeType);
    } else {
      rawContent = await recognizeViaSdk(buffer, mimeType);
    }

    const result = parseResult(rawContent);
    return NextResponse.json(result);
  } catch (error) {
    console.error("识别接口错误:", error);
    const message =
      error instanceof Error ? error.message : "服务器内部错误";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
