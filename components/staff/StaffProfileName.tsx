import { ArrowUpRight } from "lucide-react";
import { getProfileLinkUrl, PROFILE_LINK_TEXT_LIMIT } from "./profile-link";

type ProfileLinkProps = {
  name: string;
  url?: string | null;
  text?: string | null;
};

type StaffProfileNameProps = ProfileLinkProps & { heading: "h1" | "h2" };
type StaffCardBylineProps = ProfileLinkProps & { nickname?: string | null };

function renderLink({ name, url, text }: ProfileLinkProps, compact: boolean) {
  const href = getProfileLinkUrl(url);
  if (!href) return null;
  const label = typeof text === "string" && text.length <= PROFILE_LINK_TEXT_LIMIT ? text.trim() : "";
  const display = label || (compact ? new URL(href).hostname.replace(/^www\./i, "") : href);
  return (
    <a className="staffProfileLink" href={href} target="_blank" rel="noopener noreferrer" title={href}
      aria-label={`${display}（${name}，另開分頁）`}>
      <bdi>{display}</bdi>
      <ArrowUpRight size={compact ? 14 : 16} aria-hidden="true" />
    </a>
  );
}

export function StaffCardByline({ nickname, ...props }: StaffCardBylineProps) {
  const alias = nickname ? <em>✦ 暱稱｜{nickname} ✦</em> : null;
  const link = renderLink(props, true);
  if (!link) return alias;
  return <span className="staffCardByline">{alias}{link}</span>;
}

export function StaffProfileName({ heading: Heading, ...props }: StaffProfileNameProps) {
  return (
    <div className="staffProfileName">
      <Heading>{props.name}</Heading>
      {renderLink(props, false)}
    </div>
  );
}
