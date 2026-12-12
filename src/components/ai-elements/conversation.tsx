"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { UIMessage } from "ai";
import { ArrowDownIcon, DownloadIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { useCallback, useEffect } from "react";
import { StickToBottom, useStickToBottomContext } from "use-stick-to-bottom";

export type ConversationProps = ComponentProps<typeof StickToBottom>;

export const Conversation = ({ className, ...props }: ConversationProps) => (
  <StickToBottom
    className={cn("relative flex-1 overflow-y-hidden", className)}
    initial="instant"
    resize="smooth"
    role="log"
    {...props}
  />
);



/** Restore the newest messages after async history has mounted. The two
 * animation frames let the scroll container measure its final content height
 * before asking StickToBottom to move to the end. */
/** Restore the newest messages after async history has mounted.
 * Use the exact viewport/content refs provided by use-stick-to-bottom.
 * This avoids selecting the wrong nested scroller on mobile Safari. */
export const ConversationRestoreLatest = ({ enabled }: { enabled: boolean }) => {
  const { scrollToBottom, scrollRef, contentRef } = useStickToBottomContext();

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let userHasTakenControl = false;
    let frames: number[] = [];
    let timers: number[] = [];
    const viewport = scrollRef.current;
    const content = contentRef.current;

    const restore = () => {
      if (cancelled || userHasTakenControl || !viewport) return;
      // The library keeps its internal lock in sync; the direct assignment is
      // the deterministic fallback for a remounted, already-hydrated history.
      void scrollToBottom();
      viewport.scrollTop = viewport.scrollHeight;
    };

    const scheduleRestore = () => {
      if (cancelled || userHasTakenControl) return;
      frames.push(window.requestAnimationFrame(() => {
        frames.push(window.requestAnimationFrame(restore));
      }));
    };

    const settle = () => {
      scheduleRestore();
      [60, 160, 320, 650, 1100].forEach((delay) => {
        timers.push(window.setTimeout(restore, delay));
      });
    };

    const takeControl = () => {
      userHasTakenControl = true;
      timers.forEach(window.clearTimeout);
      timers = [];
    };

    const releaseForReentry = () => {
      userHasTakenControl = false;
      settle();
    };

    viewport?.addEventListener("wheel", takeControl, { passive: true });
    viewport?.addEventListener("touchmove", takeControl, { passive: true });
    viewport?.addEventListener("pointerdown", takeControl, { passive: true });

    const resizeObserver = content && typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          if (!userHasTakenControl) scheduleRestore();
        })
      : null;
    if (content) resizeObserver?.observe(content);

    const mutationObserver = content && typeof MutationObserver !== "undefined"
      ? new MutationObserver(() => {
          if (!userHasTakenControl) scheduleRestore();
        })
      : null;
    if (content) mutationObserver?.observe(content, { childList: true, subtree: true });

    const onReturn = () => {
      if (document.visibilityState === "visible") releaseForReentry();
    };
    window.addEventListener("focus", onReturn);
    window.addEventListener("pageshow", onReturn);
    document.addEventListener("visibilitychange", onReturn);

    settle();

    return () => {
      cancelled = true;
      frames.forEach(window.cancelAnimationFrame);
      timers.forEach(window.clearTimeout);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      viewport?.removeEventListener("wheel", takeControl);
      viewport?.removeEventListener("touchmove", takeControl);
      viewport?.removeEventListener("pointerdown", takeControl);
      window.removeEventListener("focus", onReturn);
      window.removeEventListener("pageshow", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [enabled, scrollToBottom, scrollRef, contentRef]);

  return null;
};

export type ConversationContentProps = ComponentProps<typeof StickToBottom.Content>;

export const ConversationContent = ({ className, ...props }: ConversationContentProps) => (
  <StickToBottom.Content className={cn("flex flex-col gap-8 p-4", className)} {...props} />
);

export type ConversationEmptyStateProps = ComponentProps<"div"> & {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
};

export const ConversationEmptyState = ({
  className,
  title = "No messages yet",
  description = "Start a conversation to see messages here",
  icon,
  children,
  ...props
}: ConversationEmptyStateProps) => (
  <div
    className={cn(
      "flex size-full flex-col items-center justify-center gap-3 p-8 text-center",
      className,
    )}
    {...props}
  >
    {children ?? (
      <>
        {icon && <div className="text-muted-foreground">{icon}</div>}
        <div className="space-y-1">
          <h3 className="font-medium text-sm">{title}</h3>
          {description && <p className="text-muted-foreground text-sm">{description}</p>}
        </div>
      </>
    )}
  </div>
);

export type ConversationScrollButtonProps = ComponentProps<typeof Button>;

export const ConversationScrollButton = ({
  className,
  alwaysVisible = false,
  ...props
}: ConversationScrollButtonProps & { alwaysVisible?: boolean }) => {
  const { isAtBottom, scrollToBottom } = useStickToBottomContext();

  const handleScrollToBottom = useCallback(() => {
    scrollToBottom();
  }, [scrollToBottom]);

  if (isAtBottom && !alwaysVisible) return null;

  return (
    <Button
      className={cn(
        "absolute bottom-4 right-4 z-30 rounded-full shadow-lg opacity-100",
        className,
      )}
      onClick={handleScrollToBottom}
      size="icon"
      type="button"
      variant="outline"
      aria-label="Go to newest message"
      title="Go to newest message"
    >
      <ArrowDownIcon className="size-4" />
      <span className="conversation-scroll-label">Mais recentes</span>
    </Button>
  );
};

const getMessageText = (message: UIMessage): string =>
  message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");

export type ConversationDownloadProps = Omit<ComponentProps<typeof Button>, "onClick"> & {
  messages: UIMessage[];
  filename?: string;
  formatMessage?: (message: UIMessage, index: number) => string;
};

const defaultFormatMessage = (message: UIMessage): string => {
  const roleLabel = message.role.charAt(0).toUpperCase() + message.role.slice(1);
  return `**${roleLabel}:** ${getMessageText(message)}`;
};

export const messagesToMarkdown = (
  messages: UIMessage[],
  formatMessage: (message: UIMessage, index: number) => string = defaultFormatMessage,
): string => messages.map((msg, i) => formatMessage(msg, i)).join("\n\n");

export const ConversationDownload = ({
  messages,
  filename = "conversation.md",
  formatMessage = defaultFormatMessage,
  className,
  children,
  ...props
}: ConversationDownloadProps) => {
  const handleDownload = useCallback(() => {
    const markdown = messagesToMarkdown(messages, formatMessage);
    const blob = new Blob([markdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [messages, filename, formatMessage]);

  return (
    <Button
      className={cn(
        "absolute top-4 right-4 rounded-full dark:bg-background dark:hover:bg-muted",
        className,
      )}
      onClick={handleDownload}
      size="icon"
      type="button"
      variant="outline"
      {...props}
    >
      {children ?? <DownloadIcon className="size-4" />}
    </Button>
  );
};
