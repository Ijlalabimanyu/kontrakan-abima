"use client";

import type { ReactNode } from "react";
import { Card, Typography } from "antd";
import Image from "next/image";

export default function LoginTemplate({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <Card className="w-full max-w-md shadow-lg">
        <div className="mb-8 text-center">
          <Image
            src="/images/rumaio-logo.png"
            alt="Rumaio"
            width={64}
            height={64}
            priority
            className="mx-auto mb-3"
          />
          <Typography.Title level={3}>RUMAIO</Typography.Title>
          <Typography.Text type="secondary">
            Silakan login untuk mengelola kontrakan Anda.
          </Typography.Text>
        </div>
        {children}
      </Card>
    </main>
  );
}
