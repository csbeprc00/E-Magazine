"use client";

import { useActionState } from "react";
import { saveSettingsAction } from "@/app/admin/actions";
import { Card, Field, Notice, btnPrimary, inputCls } from "./ui";
import FileUpload from "./FileUpload";

type S = Record<string, string>;

export default function SettingsForm({ settings }: { settings: S }) {
  const [state, action, pending] = useActionState(saveSettingsAction, undefined);
  const text = (key: string, label: string, hint?: string, area = false) => (
    <Field label={label} hint={hint}>
      {area ? (
        <textarea name={key} rows={5} defaultValue={settings[key]} className={inputCls} />
      ) : (
        <input name={key} defaultValue={settings[key]} className={inputCls} />
      )}
    </Field>
  );
  const yesNo = (key: string, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <select name={key} defaultValue={settings[key] === "1" ? "1" : "0"} className={inputCls}>
        <option value="1">Show</option>
        <option value="0">Hide</option>
      </select>
    </Field>
  );
  const color = (key: string, label: string) => (
    <Field label={label}>
      <div className="mt-1 flex items-center gap-2">
        <input type="color" defaultValue={settings[key]} onChange={(e) => {
          const t = e.currentTarget.parentElement?.querySelector<HTMLInputElement>(`input[name="${key}"]`);
          if (t) t.value = e.currentTarget.value.toUpperCase();
        }} className="h-9 w-12 cursor-pointer rounded border border-[#cfd9d2]" />
        <input name={key} defaultValue={settings[key]} className={`${inputCls} mt-0 font-mono`} pattern="#[0-9a-fA-F]{6}" />
      </div>
    </Field>
  );

  return (
    <form action={action} className="space-y-5">
      {state?.error && <Notice kind="error">{state.error}</Notice>}
      {state?.ok && <Notice>{state.ok}</Notice>}

      <Card title="Site name">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("siteTitleBn", "Site title (Bangla)")}
          {text("siteTitleEn", "Site title (English)")}
          {text("orgNameBn", "Organisation (Bangla)")}
          {text("orgNameEn", "Organisation (English)")}
          {text("taglineBn", "Intro line on the main page (Bangla)")}
          {text("taglineEn", "Intro line on the main page (English)")}
        </div>
      </Card>

      <Card title="Logo">
        <FileUpload name="logoUrl" label="Logo (shown in the header and browser tab)" accept="image/*" defaultValue={settings.logoUrl} hint="Square PNG with a transparent background works best, e.g. the BEPRC emblem." />
      </Card>

      <Card title="Default editorial board">
        <p className="mb-3 text-xs text-[#5b6660]">Shown on issue pages that don’t have their own editorial board. One name per line.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("editorialBoardBn", "Bangla", undefined, true)}
          {text("editorialBoardEn", "English", undefined, true)}
        </div>
      </Card>

      <Card title="Search engines (Google, Bing)">
        <p className="mb-3 text-xs text-[#5b6660]">
          To show your articles in Google: open <b>search.google.com/search-console</b>, add this website, choose the
          “HTML tag” method and paste only the <i>content</i> code here (for example <code>abc123XYZ…</code>). Then submit
          <code> /sitemap.xml</code> in Search Console.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("googleVerification", "Google verification code")}
          {text("bingVerification", "Bing verification code (optional)")}
        </div>
        <div className="mt-4">{text("seoKeywords", "Topics of the newsletter (comma separated)", "Added to every page as search topics")}</div>
      </Card>

      <Card title="Links and footer">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("mainSiteUrl", "BEPRC main website", "Linked in the header and footer")}
          {text("contactEmail", "Contact email")}
          {text("contactPhone", "Contact phone")}
          {text("facebookUrl", "Facebook page link")}
          {text("youtubeUrl", "YouTube channel link")}
          {text("linkedinUrl", "LinkedIn page link")}
          {text("addressBn", "Address (Bangla)", undefined, true)}
          {text("addressEn", "Address (English)", undefined, true)}
          {text("footerBn", "Footer text (Bangla)")}
          {text("footerEn", "Footer text (English)")}
        </div>
      </Card>

      <Card title="Main page sections">
        <div className="grid gap-4 sm:grid-cols-2">
          {yesNo("showMostRead", "“Most read” articles", "Appears after an article has been viewed")}
          {yesNo("subscribeEnabled", "Email subscribe box", "Sign-ups appear under Subscribers")}
        </div>
      </Card>

      <Card title="Theme colors">
        <div className="grid gap-4 sm:grid-cols-3">
          {color("colorPrimary", "Main green (header, buttons)")}
          {color("colorPrimaryDark", "Dark green (menu bar, headings)")}
          {color("colorAccent", "Accent red (Latest Issue badge)")}
        </div>
      </Card>

      <div className="sticky bottom-0 -mx-1 flex justify-end bg-[#f6f8f7]/95 px-1 py-3">
        <button disabled={pending} className={btnPrimary}>{pending ? "Saving…" : "Save settings"}</button>
      </div>
    </form>
  );
}
