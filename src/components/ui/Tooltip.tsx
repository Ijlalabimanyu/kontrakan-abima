"use client";

import { Tooltip as AntTooltip } from "antd";
import type { ComponentProps } from "react";

export type TooltipProps = ComponentProps<typeof AntTooltip>;

const defaultTooltipStyles: NonNullable<TooltipProps["styles"]> = {
  root: {
    zIndex: 1070,
  },
  container: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    minWidth: 64,
    padding: "7px 12px",
    borderRadius: 10,
    fontSize: 14,
    fontWeight: 600,
    lineHeight: 1.4,
    letterSpacing: "0.01em",
    boxShadow: "0 6px 18px rgba(23, 63, 53, 0.18)",
  },
  arrow: {
    borderRadius: 2,
  },
};

export default function Tooltip({
  placement = "top",
  color = "#173F35",
  arrow = { pointAtCenter: true },
  mouseEnterDelay = 0.15,
  mouseLeaveDelay = 0.1,
  styles,
  className,
  ...props
}: TooltipProps) {
  return (
    <AntTooltip
      {...props}
      placement={placement}
      color={color}
      arrow={arrow}
      mouseEnterDelay={mouseEnterDelay}
      mouseLeaveDelay={mouseLeaveDelay}
      styles={styles ?? defaultTooltipStyles}
      className={className}
    />
  );
}
