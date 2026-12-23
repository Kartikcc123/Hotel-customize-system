import type { Hotel, LanguageCode, PageSection, SitePage } from '../types/platform';

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeOldTerms(oldTerms: Array<string | undefined | null>, newTerm: string): string[] {
  const targetLower = newTerm.trim().toLowerCase();
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const candidate of oldTerms) {
    const trimmed = typeof candidate === 'string' ? candidate.trim() : '';
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (lower === targetLower || seen.has(lower)) continue;
    seen.add(lower);
    unique.push(trimmed);
  }

  // Replace longest matches first so partial prefixes do not split full terms.
  return unique.sort((a, b) => b.length - a.length);
}

export interface ReplaceTextOptions {
  wholeWord?: boolean;
  protectSubstrings?: Array<string | undefined | null>;
}

export function replaceTermInText(
  text: string | undefined,
  oldTerms: Array<string | undefined | null>,
  newTerm: string,
  options: ReplaceTextOptions = {}
): { value: string | undefined; changed: boolean } {
  if (typeof text !== 'string' || !text) {
    return { value: text, changed: false };
  }
  const cleanNew = newTerm.trim();
  if (!cleanNew) {
    return { value: text, changed: false };
  }

  const patterns = normalizeOldTerms(oldTerms, cleanNew);
  if (patterns.length === 0) {
    return { value: text, changed: false };
  }

  // Temporarily shield protected substrings (e.g. an unchanged hotel name that contains the old city)
  const masks: Array<{ token: string; original: string }> = [];
  let working = text;

  const protectedList = (options.protectSubstrings || [])
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter((s) => s.length > 0)
    .sort((a, b) => b.length - a.length);

  for (const prot of protectedList) {
    const protRegex = new RegExp(escapeRegExp(prot), 'gi');
    working = working.replace(protRegex, (match) => {
      const token = `\u0000PROTECTED_${masks.length}\u0000`;
      masks.push({ token, original: match });
      return token;
    });
  }

  const alternation = patterns.map(escapeRegExp).join('|');
  const regex = options.wholeWord
    ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternation})(?![\\p{L}\\p{N}])`, 'giu')
    : new RegExp(alternation, 'gi');

  working = working.replace(regex, cleanNew);

  for (let i = masks.length - 1; i >= 0; i--) {
    working = working.split(masks[i].token).join(masks[i].original);
  }

  return { value: working, changed: working !== text };
}

export function replaceHotelNameInText(
  text: string | undefined,
  oldNames: Array<string | undefined | null>,
  newName: string
): { value: string | undefined; changed: boolean } {
  return replaceTermInText(text, oldNames, newName);
}

export function resolveHotelTokens(
  text: string | undefined,
  tokens: { hotelName: string; city?: string; state?: string }
): string {
  if (!text) return '';
  let out = text.replace(/\{\{\s*hotelName\s*\}\}/gi, tokens.hotelName);
  if (tokens.city) {
    out = out.replace(/\{\{\s*city\s*\}\}/gi, tokens.city);
  }
  if (tokens.state) {
    out = out.replace(/\{\{\s*state\s*\}\}/gi, tokens.state);
  }
  return out;
}

export function resolveHotelNameTokens(text: string | undefined, hotelName: string): string {
  return resolveHotelTokens(text, { hotelName });
}

function replaceInSection(
  section: PageSection,
  oldTerms: string[],
  newTerm: string,
  options: ReplaceTextOptions
): { section: PageSection; count: number } {
  let count = 0;

  const titleRes = replaceTermInText(section.title, oldTerms, newTerm, options);
  if (titleRes.changed) count++;

  const subtitleRes = replaceTermInText(section.subtitle, oldTerms, newTerm, options);
  if (subtitleRes.changed) count++;

  const bodyRes = replaceTermInText(section.body, oldTerms, newTerm, options);
  if (bodyRes.changed) count++;

  const ctaRes = replaceTermInText(section.ctaLabel, oldTerms, newTerm, options);
  if (ctaRes.changed) count++;

  let nextItems = section.items;
  if (Array.isArray(section.items) && section.items.length > 0) {
    let itemsChanged = false;
    nextItems = section.items.map((item) => {
      const iTitle = replaceTermInText(item.title, oldTerms, newTerm, options);
      const iSub = replaceTermInText(item.subtitle, oldTerms, newTerm, options);
      const iDesc = replaceTermInText(item.description, oldTerms, newTerm, options);
      const iMeta = replaceTermInText(item.meta, oldTerms, newTerm, options);
      if (iTitle.changed || iSub.changed || iDesc.changed || iMeta.changed) {
        itemsChanged = true;
        if (iTitle.changed) count++;
        if (iSub.changed) count++;
        if (iDesc.changed) count++;
        if (iMeta.changed) count++;
        return {
          ...item,
          title: iTitle.value ?? item.title,
          subtitle: iSub.value,
          description: iDesc.value,
          meta: iMeta.value,
        };
      }
      return item;
    });
    if (!itemsChanged) nextItems = section.items;
  }

  if (count === 0) {
    return { section, count: 0 };
  }

  return {
    section: {
      ...section,
      title: titleRes.value ?? section.title,
      subtitle: subtitleRes.value,
      body: bodyRes.value,
      ctaLabel: ctaRes.value,
      items: nextItems,
    },
    count,
  };
}

export function replaceTermInPages(
  pages: SitePage[],
  oldTerms: Array<string | undefined | null>,
  newTerm: string,
  options: ReplaceTextOptions = {}
): { pages: SitePage[]; count: number } {
  const cleanNew = newTerm.trim();
  const normalizedOld = normalizeOldTerms(oldTerms, cleanNew);
  if (!cleanNew || normalizedOld.length === 0) {
    return { pages, count: 0 };
  }

  let totalCount = 0;
  const now = new Date().toISOString();

  const updatedPages = pages.map((page) => {
    let pageCount = 0;

    const titleRes = replaceTermInText(page.title, normalizedOld, cleanNew, options);
    if (titleRes.changed) pageCount++;

    const heroTitleRes = replaceTermInText(page.heroTitle, normalizedOld, cleanNew, options);
    if (heroTitleRes.changed) pageCount++;

    const heroSubRes = replaceTermInText(page.heroSubtitle, normalizedOld, cleanNew, options);
    if (heroSubRes.changed) pageCount++;

    const seoTitleRes = replaceTermInText(page.seoTitle, normalizedOld, cleanNew, options);
    if (seoTitleRes.changed) pageCount++;

    const seoDescRes = replaceTermInText(page.seoDescription, normalizedOld, cleanNew, options);
    if (seoDescRes.changed) pageCount++;

    const updatedSections = (page.sections || []).map((section) => {
      const res = replaceInSection(section, normalizedOld, cleanNew, options);
      pageCount += res.count;
      return res.section;
    });

    if (pageCount === 0) {
      return page;
    }

    totalCount += pageCount;
    return {
      ...page,
      title: titleRes.value ?? page.title,
      heroTitle: heroTitleRes.value ?? page.heroTitle,
      heroSubtitle: heroSubRes.value ?? page.heroSubtitle,
      seoTitle: seoTitleRes.value,
      seoDescription: seoDescRes.value,
      sections: updatedSections,
      updatedAt: now,
    };
  });

  return { pages: updatedPages, count: totalCount };
}

export function replaceHotelNameInPages(
  pages: SitePage[],
  oldNames: Array<string | undefined | null>,
  newName: string
): { pages: SitePage[]; count: number } {
  return replaceTermInPages(pages, oldNames, newName);
}

export interface HotelIdentitySyncResult {
  patch: Partial<Hotel>;
  renamed: boolean;
  cityChanged: boolean;
  oldName: string;
  newName: string;
  oldCity: string;
  newCity: string;
  replacedCount: number;
}

export function propagateHotelIdentitySync(
  existing: Hotel,
  patch: Partial<Hotel>
): HotelIdentitySyncResult {
  const oldName = existing.name.trim();
  const rawNewName = typeof patch.name === 'string' ? patch.name.trim() : '';
  const renamed = Boolean(rawNewName && rawNewName !== oldName);
  const newName = renamed ? rawNewName : oldName;

  const oldCity = existing.city.trim();
  const rawNewCity = typeof patch.city === 'string' ? patch.city.trim() : '';
  const cityChanged = Boolean(rawNewCity && rawNewCity !== oldCity);
  const newCity = cityChanged ? rawNewCity : oldCity;

  if (!renamed && !cityChanged) {
    return {
      patch,
      renamed: false,
      cityChanged: false,
      oldName,
      newName: oldName,
      oldCity,
      newCity: oldCity,
      replacedCount: 0,
    };
  }

  let replacedCount = 0;

  let mergedBrand = {
    ...existing.brand,
    ...(patch.brand || {}),
  };

  let mergedSeo = {
    ...existing.seo,
    ...(patch.seo || {}),
  };

  let nextPublishedPages = patch.publishedPages || existing.publishedPages || [];
  let nextDraftPages = patch.draftPages || existing.draftPages || [];
  let nextTranslations: Partial<Record<LanguageCode, Record<string, string>>> = {
    ...(patch.customTranslations || existing.customTranslations || {}),
  };

  const applyPass = (
    oldTerms: Array<string | undefined | null>,
    newTerm: string,
    options: ReplaceTextOptions = {}
  ) => {
    const taglineRes = replaceTermInText(mergedBrand.tagline, oldTerms, newTerm, options);
    if (taglineRes.changed && taglineRes.value) {
      mergedBrand = { ...mergedBrand, tagline: taglineRes.value };
      replacedCount++;
    }

    const addressRes = replaceTermInText(mergedBrand.address, oldTerms, newTerm, options);
    if (addressRes.changed && addressRes.value) {
      mergedBrand = { ...mergedBrand, address: addressRes.value };
      replacedCount++;
    }

    const metaTitleRes = replaceTermInText(mergedSeo.metaTitle, oldTerms, newTerm, options);
    if (metaTitleRes.changed && metaTitleRes.value) {
      mergedSeo = { ...mergedSeo, metaTitle: metaTitleRes.value };
      replacedCount++;
    }

    const metaDescRes = replaceTermInText(mergedSeo.metaDescription, oldTerms, newTerm, options);
    if (metaDescRes.changed && metaDescRes.value) {
      mergedSeo = { ...mergedSeo, metaDescription: metaDescRes.value };
      replacedCount++;
    }

    if (Array.isArray(mergedSeo.keywords)) {
      mergedSeo = {
        ...mergedSeo,
        keywords: mergedSeo.keywords.map((kw) => {
          const kwRes = replaceTermInText(kw, oldTerms, newTerm, options);
          if (kwRes.changed) replacedCount++;
          return kwRes.value ?? kw;
        }),
      };
    }

    const pubPagesRes = replaceTermInPages(nextPublishedPages, oldTerms, newTerm, options);
    const draftPagesRes = replaceTermInPages(nextDraftPages, oldTerms, newTerm, options);
    nextPublishedPages = pubPagesRes.pages;
    nextDraftPages = draftPagesRes.pages;
    replacedCount += pubPagesRes.count;

    const updatedTrans: Partial<Record<LanguageCode, Record<string, string>>> = {};
    for (const [langCode, dict] of Object.entries(nextTranslations)) {
      if (!dict) continue;
      const nextDict: Record<string, string> = {};
      for (const [k, v] of Object.entries(dict)) {
        const res = replaceTermInText(v, oldTerms, newTerm, options);
        if (res.changed) replacedCount++;
        nextDict[k] = res.value ?? v;
      }
      updatedTrans[langCode as LanguageCode] = nextDict;
    }
    nextTranslations = updatedTrans;
  };

  // Pass 1: Hotel Name replacement
  if (renamed) {
    replacedCount += 1; // hotel.name itself
    const oldLogoText = existing.brand?.logoText?.trim() || '';
    const incomingLogoText = patch.brand?.logoText?.trim();
    const userExplicitlyCustomizedLogo =
      typeof incomingLogoText === 'string' &&
      incomingLogoText.length > 0 &&
      incomingLogoText.toLowerCase() !== oldLogoText.toLowerCase() &&
      incomingLogoText.toLowerCase() !== oldName.toLowerCase() &&
      incomingLogoText.toLowerCase() !== newName.toLowerCase();

    const oldNames = userExplicitlyCustomizedLogo ? [oldName] : [oldName, oldLogoText];

    if (!userExplicitlyCustomizedLogo) {
      if (mergedBrand.logoText !== newName) replacedCount++;
      mergedBrand = { ...mergedBrand, logoText: newName };
    }

    applyPass(oldNames, newName);
  }

  // Pass 2: City replacement (whole-word, shielding unchanged hotel name if it contains the old city)
  if (cityChanged) {
    replacedCount += 1; // hotel.city itself
    const protect = [newName, mergedBrand.logoText].filter(
      (s) => Boolean(s) && s.trim().toLowerCase() !== oldCity.toLowerCase()
    );
    applyPass([oldCity], newCity, {
      wholeWord: true,
      protectSubstrings: protect,
    });
  }

  return {
    patch: {
      ...patch,
      name: newName,
      city: newCity,
      brand: mergedBrand,
      seo: mergedSeo,
      publishedPages: nextPublishedPages,
      draftPages: nextDraftPages,
      customTranslations: nextTranslations,
    },
    renamed,
    cityChanged,
    oldName,
    newName,
    oldCity,
    newCity,
    replacedCount,
  };
}

export function propagateHotelRename(
  existing: Hotel,
  patch: Partial<Hotel>
): HotelIdentitySyncResult {
  return propagateHotelIdentitySync(existing, patch);
}
