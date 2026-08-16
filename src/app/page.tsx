"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Upload, Download, FileSpreadsheet, Loader2, Eye, Trash2, Share2 } from "lucide-react";

interface RecognizedRow {
  品项名称: string;
  单位: string;
  实发数量: string;
}

interface RecognizeResult {
  rows: RecognizedRow[];
  metadata?: {
    门店?: string;
    订货日期?: string;
    到货日期?: string;
    收货人?: string;
  };
}

export default function Home() {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [recognizing, setRecognizing] = useState(false);
  const [result, setResult] = useState<RecognizeResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [showInstallTip, setShowInstallTip] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Show install tip on first visit
  useEffect(() => {
    const hasVisited = localStorage.getItem("hasVisited");
    if (!hasVisited) {
      setShowInstallTip(true);
      localStorage.setItem("hasVisited", "true");
      setTimeout(() => setShowInstallTip(false), 5000);
    }
  }, []);

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("请上传图片文件（支持 JPG、PNG 等格式）");
      return;
    }
    setError(null);
    setResult(null);
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setImagePreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  }, []);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleRecognize = async () => {
    if (!imageFile) return;
    setRecognizing(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("image", imageFile);

      const res = await fetch("/api/recognize", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || `识别失败 (${res.status})`);
      }

      const data: RecognizeResult = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "识别过程出错，请重试");
    } finally {
      setRecognizing(false);
    }
  };

  const handleDownload = () => {
    if (!result?.rows.length) return;

    import("xlsx").then((XLSX) => {
      const wsData = [
        ["品项名称", "单位", "实发数量"],
        ...result.rows.map((r) => [r.品项名称, r.单位, r.实发数量]),
      ];
      const ws = XLSX.utils.aoa_to_sheet(wsData);

      ws["!cols"] = [
        { wch: 20 },
        { wch: 8 },
        { wch: 12 },
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "识别结果");
      XLSX.writeFile(wb, "识别结果.xlsx");
    });
  };

  const handleClear = () => {
    setImagePreview(null);
    setImageFile(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 pb-20">
      {/* Install Tip */}
      {showInstallTip && (
        <div className="fixed top-4 left-4 right-4 z-50 rounded-xl bg-emerald-500 px-4 py-3 text-white shadow-lg animate-in fade-in slide-in-from-top-4">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 flex-shrink-0" />
            <p className="text-sm">
              点击浏览器菜单中的"添加到主屏幕"，即可像 App 一样使用
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/60 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-3xl px-4 py-3 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 shadow-md shadow-emerald-200">
            <FileSpreadsheet className="h-4 w-4 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-base font-bold text-slate-900 truncate">图片识别转 Excel</h1>
            <p className="text-xs text-slate-500 truncate">上传单据图片，自动识别并生成表格</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 space-y-6">
        {/* Upload Area */}
        <section className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-4 sm:p-6 transition-all">
          <div
            className={`flex flex-col items-center justify-center gap-4 rounded-xl p-6 sm:p-8 transition-all ${
              dragActive
                ? "border-emerald-300 bg-emerald-50"
                : imagePreview
                  ? "bg-slate-50"
                  : "bg-slate-50/50"
            }`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
          >
            {imagePreview ? (
              <div className="w-full space-y-4">
                <div className="relative overflow-hidden rounded-xl border border-slate-200 shadow-sm">
                  <img
                    src={imagePreview}
                    alt="预览"
                    className="w-full object-contain max-h-64 sm:max-h-80"
                  />
                </div>
                <div className="flex items-center justify-center gap-3">
                  <button
                    onClick={handleRecognize}
                    disabled={recognizing}
                    className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 px-5 py-3 text-sm font-medium text-white shadow-md shadow-emerald-200 transition-all active:scale-95 disabled:opacity-60 min-w-[120px] justify-center"
                  >
                    {recognizing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        识别中...
                      </>
                    ) : (
                      <>
                        <Eye className="h-4 w-4" />
                        开始识别
                      </>
                    )}
                  </button>
                  <button
                    onClick={handleClear}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-600 transition-all active:scale-95"
                  >
                    <Trash2 className="h-4 w-4" />
                    清除
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-100 to-teal-100">
                  <Upload className="h-7 w-7 text-emerald-600" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium text-slate-700">
                    拖拽图片到此处，或{" "}
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="text-emerald-600 font-semibold underline underline-offset-2"
                    >
                      点击上传
                    </button>
                  </p>
                  <p className="mt-1 text-xs text-slate-400">支持 JPG、PNG 等格式</p>
                </div>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleInputChange}
              className="hidden"
            />
          </div>
        </section>

        {/* Error */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Recognition Result */}
        {result && result.rows.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">识别结果</h2>
                <p className="text-xs text-slate-500">共 {result.rows.length} 条记录</p>
              </div>
              <button
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-blue-200 transition-all active:scale-95"
              >
                <Download className="h-4 w-4" />
                下载 Excel
              </button>
            </div>

            {/* Metadata */}
            {result.metadata && Object.keys(result.metadata).length > 0 && (
              <div className="border-b border-slate-100 bg-slate-50/50 px-4 py-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                {Object.entries(result.metadata).map(([key, val]) => (
                  <span key={key}>
                    <span className="font-medium text-slate-600">{key}：</span>
                    {val}
                  </span>
                ))}
              </div>
            )}

            {/* Table */}
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full text-sm min-w-[400px]">
                <thead>
                  <tr className="bg-slate-50 text-left text-xs font-medium text-slate-500">
                    <th className="px-4 py-2.5 w-10">#</th>
                    <th className="px-4 py-2.5">品项名称</th>
                    <th className="px-4 py-2.5 w-16">单位</th>
                    <th className="px-4 py-2.5 w-20">实发数量</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.rows.map((row, idx) => (
                    <tr key={idx} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-2.5 text-slate-400 text-xs">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-800">{row.品项名称}</td>
                      <td className="px-4 py-2.5 text-slate-600">{row.单位}</td>
                      <td className="px-4 py-2.5 text-slate-600 font-medium">{row.实发数量}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Empty state */}
        {!result && !recognizing && !error && (
          <div className="text-center py-8 text-slate-400">
            <FileSpreadsheet className="mx-auto h-10 w-10 text-slate-300 mb-2" />
            <p className="text-sm">上传图片后，识别结果将在此展示</p>
          </div>
        )}
      </main>
    </div>
  );
}
