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
export const ConversationRestoreLatest = ({ enabled }: { enabled: boolean }) => {
  const { scrollToBottom } = useStickToBottomContext();

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let userHasTakenControl = false;
    let frames: number[] = [];
    let timers: number[] = [];
    const root = document.querySelector<HTMLElement>(".messenger-conversation");
    const content = root?.querySelector<HTMLElement>(".messenger-messages");

    // StickToBottom owns the viewport. Find that viewport (never the inner
    // content node) so the DOM fallback remains correct if its API runs before
    // the mobile layout has finished mounting.
    const findViewport = () => {
      if (!root) return null;
      const candidates = [
        root,
        ...Array.from(root.querySelectorAll<HTMLElement>("*")),
      ];
      return candidates.find((node) => {
        if (node === content) return false;
        const style = window.getComputedStyle(node);
        return node.scrollHeight > node.clientHeight + 2 &&
          /auto|scroll|overlay/.test(style.overflowY);
      }) ?? null;
    };

    const restore = () => {
      if (cancelled || userHasTakenControl) return;
      scrollToBottom();
      const viewport = findViewport();
      if (viewport) viewport.scrollTop = viewport.scrollHeight;
    };

    const scheduleRestore = () => {
      if (cancelled || userHasTakenControl) return;
      frames.push(window.requestAnimationFrame(() => {
        frames.push(window.requestAnimationFrame(restore));
      }));
    };

    const settle = () => {
      scheduleRestore();
      [80, 180, 400, 800, 1200, 1800].forEach((delay) => {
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

    const viewport = findViewport();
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

    const intersectionObserver = root && typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((entries) => {
          if (entries.some((entry) => entry.isIntersecting)) releaseForReentry();
        }, { threshold: 0.01 })
      : null;
    if (root) intersectionObserver?.observe(root);

    const onReturn = () => releaseForReentry();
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
      intersectionObserver?.disconnect();
      viewport?.removeEventListener("wheel", takeControl);
      viewport?.removeEventListener("touchmove", takeControl);
      viewport?.removeEventListener("pointerdown", takeControl);
      window.removeEventListener("focus", onReturn);
      window.removeEventListener("pageshow", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [enabled, scrollToBottom]);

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
