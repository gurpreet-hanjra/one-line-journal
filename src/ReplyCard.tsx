import type { TodayReply } from './useTodayReply'

/** The journal's answer to today's line. */
export function ReplyCard({ reply }: { reply: TodayReply }) {
  return (
    <div className="reply-slot" aria-live="polite">
      <div className="reply-room">
        <div className="reply" key={reply.thinking ? 'thinking' : reply.text}>
          {reply.thinking ? (
            <span className="thinking" role="img" aria-label="Writing a reply"><i /><i /><i /></span>
          ) : (
            <p>{reply.text}</p>
          )}
          {reply.kind === 'help' && (
            <p>
              In Germany, TelefonSeelsorge is free, day and night: <a href="tel:116123">116 123</a>.
              {' '}Elsewhere, find a line at <a href="https://findahelpline.com" target="_blank" rel="noreferrer">findahelpline.com</a>.
              {' '}If you are in danger right now, call your emergency number, <a href="tel:112">112</a> in Europe.
            </p>
          )}
        </div>
        {reply.onUseAi && (
          <button type="button" className="reply-ai" onClick={reply.onUseAi}>
            Let Chrome’s AI write replies (large one-time download, stays on this device)
          </button>
        )}
        {reply.downloading !== null && (
          <p className="reply-ai" aria-live="off">Downloading the AI: {Math.round(reply.downloading * 100)}%</p>
        )}
      </div>
    </div>
  )
}
