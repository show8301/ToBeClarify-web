import { ArrowUpRight, CalendarDays, MapPin, Snowflake, Sparkles, Users } from "lucide-react";
import { blockNames, eventPeriod, httpsLink, phases } from "./presentation";
import type { EventBlock, EventContent, EventStatus } from "./types";

type StoryProps = {
  title: string;
  summary: string;
  cover: string;
  period: string;
  end: string;
  details: string[];
  content?: EventContent | null;
  phase?: EventStatus["phase"];
  preview?: boolean;
  photos: number;
};

function StoryBlock({ block, index }: { block: EventBlock; index: number }) {
  const prizes = block.kind === "prizes";
  return (
    <section className="report-block" data-kind={block.kind}>
      <h3><span>{String(index + 1).padStart(2, "0")}</span>{block.title.trim() || blockNames[block.kind]}</h3>
      <ul>
        {block.lines.map((line, i) => (
          <li key={line.id}>
            {prizes && <b>{line.label.trim() || `第 ${i + 1} 名`}</b>}
            <span>{line.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ReportStory({ title, summary, cover, period, end, details, content, phase, preview, photos }: StoryProps) {
  const headline = content?.headline.trim() || title;
  const date = eventPeriod(period, content?.startsAt, end);
  const link = httpsLink(content?.actionUrl || "");
  const linkText = <>{content?.actionLabel.trim() || "查看連結"} <ArrowUpRight size={17} aria-hidden="true" /></>;
  const blocks = (content?.blocks ?? []).map((block) => ({
    ...block, lines: block.lines.filter((line) => line.text.trim()),
  })).filter((block) => block.lines.length);
  const Icon = content?.theme === "christmas" ? Snowflake : Sparkles;
  return (
    <article className="report-story" data-theme={content?.theme ?? "dream"}>
      <div className={cover ? "report-hero has-art" : "report-hero"}>
        <div className="report-lead">
          <div className="report-kicker">
            <Icon size={16} aria-hidden="true" />
            {phase ? phases[phase] : "EORZEA WEEKLY"}
            {headline !== title && <span>{title}</span>}
          </div>
          <h2>{headline}</h2>
          {summary && <p>{summary}</p>}
          {link && (preview
            ? <span className="report-link">{linkText}</span>
            : <a className="report-link" href={link} target="_blank" rel="noopener noreferrer">{linkText}</a>
          )}
        </div>
        {cover && <img src={cover} alt="" decoding="async" />}
      </div>
      {(date || content?.location || content?.capacity) && (
        <dl className="report-facts">
          {date && <div><dt><CalendarDays size={16} />活動期間</dt><dd>{date}</dd></div>}
          {content?.location && <div><dt><MapPin size={16} />活動地點</dt><dd>{content.location}</dd></div>}
          {content?.capacity && <div><dt><Users size={16} />參與方式</dt><dd>{content.capacity}</dd></div>}
        </dl>
      )}
      {content ? (
        <div className="report-blocks">
          {blocks.map((block, index) => <StoryBlock key={block.id} block={block} index={index} />)}
        </div>
      ) : details.length > 0 && (
        <div className="report-prose">
          {details.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </div>
      )}
      {photos > 0 && (
        <div className="report-photos">
          <span>活動花絮 · {photos} 張</span>
          {!preview && <button type="button" onClick={() => document.getElementById("weekly-photos")?.scrollIntoView()}>查看照片 ↓</button>}
        </div>
      )}
    </article>
  );
}
