"use client";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

export function ToastDemoButton({ label, message }: { label: string; message: string }) {
  const toast = useToast();
  return (
    <Button variant="gold" block onClick={() => toast(message)}>
      {label}
    </Button>
  );
}
