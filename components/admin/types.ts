export type ToastTone = "success" | "error";

export type Notify = (message: string, tone?: ToastTone) => void;

export type AdminTab = "schedule" | "timeoff" | "earnings" | "pricing";
