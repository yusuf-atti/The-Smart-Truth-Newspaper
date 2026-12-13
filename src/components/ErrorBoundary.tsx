import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendly = 'حدث خطأ غير متوقع أثناء تشغيل التطبيق.';
    if (error.message.includes('Missing or insufficient permissions')) {
      friendly = 'تعذّر تنفيذ العملية بسبب صلاحيات الحساب. يرجى تسجيل الدخول والمحاولة مجدداً.';
    } else if (error.message.includes('Quota exceeded')) {
      friendly = 'تم بلوغ الحد اليومي المؤقت لقاعدة البيانات، يرجى المحاولة لاحقاً.';
    }
    return {
      hasError: true,
      message: friendly,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-white dark:bg-[#0E0E0F] text-neutral-950 dark:text-white flex items-center justify-center p-6"
        >
          <div className="max-w-md w-full border border-neutral-200 dark:border-neutral-800 p-8 text-center">
            <p className="text-xs font-semibold text-[#991B1B] dark:text-red-400 mb-2">
              صحيفة الحقيقة الإلكترونية
            </p>
            <h1 className="font-editorial text-2xl font-bold mb-3">
              نعتذر عن هذا الخلل المؤقت
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] transition-colors"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
