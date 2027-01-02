/** What the "Save job" bookmark reads from a page. parseCapture in capture.ts works out what it means. */
export interface Capture {
    url: string;
    title: string;
    /** The page's structured data about the job, which many careers sites include for search engines. */
    posting?: unknown;
    /** The text at the top of a LinkedIn job, and what comes after it. */
    card?: { role: string; company: string; text: string; more: string };
    heading?: string;
    site?: string;
    place?: string;
    contact?: string;
    /** What LinkedIn says about the company, which includes its industry. */
    about?: string;
}

/**
 * Runs on the job page, as a bookmark, and opens the app with what it found.
 * It is turned into text, so it can't use anything from outside the function.
 * People have to reinstall the bookmark to get changes made here, so leave as much as possible to parseCapture.
 */
export function collectJob(appUrl: string) {
    const text = (element?: Element | null) => ((element as HTMLElement | null | undefined)?.innerText ?? '').trim();
    // Parts of a page can be inside frames or shadow roots.
    const roots: ParentNode[] = [document];
    for (let i = 0; i < roots.length && i < 50; i++) {
        roots[i].querySelectorAll('*').forEach(element => {
            if (element.shadowRoot) roots.push(element.shadowRoot);
            if (element.tagName === 'IFRAME') {
                try {
                    const frame = (element as HTMLIFrameElement).contentDocument;
                    if (frame) roots.push(frame);
                } catch { /* A frame from another site can't be read. */ }
            }
        });
    }
    const all = (selector: string) => roots.flatMap(root => [...root.querySelectorAll(selector)]);
    const firstText = (selector: string) => all(selector).map(text).find(Boolean)?.slice(0, 200);

    const capture: Capture = { url: location.href, title: document.title.slice(0, 300) };

    for (const script of all('script[type="application/ld+json"]')) {
        try {
            const data = JSON.parse(script.textContent ?? '');
            const posting = [data, data['@graph']].flat().find(item => item && [item['@type']].flat().includes('JobPosting'));
            if (posting) {
                const { title, hiringOrganization, jobLocation, jobLocationType, baseSalary, industry, occupationalCategory } = posting;
                capture.posting = { title, hiringOrganization: { name: hiringOrganization?.name ?? hiringOrganization }, jobLocation: [jobLocation].flat().slice(0, 5), jobLocationType, baseSalary, industry, occupationalCategory };
                break;
            }
        } catch { /* Not valid JSON. */ }
    }

    if (/(^|\.)linkedin\.com$/.test(location.hostname)) {
        const id = (/[?&]currentJobId=(\d+)/.exec(location.search) ?? /\/jobs\/view\/(?:[^/]*-)?(\d+)/.exec(location.pathname))?.[1];
        const titleRole = document.title.replace(/^\(\d+\+?\)\s*/, '').split(' | ')[0];
        const companyLink = (element: Element) => [...element.querySelectorAll('a[href*="/company/"]')].find(link => text(link));
        // Class names change often, so look for the smallest area with both the job's title and a link to the company.
        const titles = [
            ...all(`h1, [class*="job-title"], [class*="topcard__title"]${id ? `, a[href*="/jobs/view/${id}"]` : ''}`),
            ...all('p, span, div').filter(element => element.childElementCount === 0 && element.textContent?.trim() === titleRole),
        ].filter(element => text(element));
        let cardArea: Element | null = null;
        for (const element of titles) {
            let area = element.parentElement;
            for (let i = 0; area && i < 10 && !companyLink(area); i++) area = area.parentElement;
            const link = area && companyLink(area);
            if (!area || !link) continue;
            // The location is beside how long ago the job was posted, which can be a little further out.
            let outer: Element = area;
            for (let i = 0; i < 4 && !/\bago\b/.test(text(outer)) && outer.parentElement; i++) outer = outer.parentElement;
            if (!/\bago\b/.test(text(outer))) outer = area;
            if (capture.card && text(outer).length >= capture.card.text.length) continue;
            capture.card = { role: text(element).slice(0, 300), company: text(link).slice(0, 300), text: text(outer), more: '' };
            cardArea = outer;
        }
        if (capture.card) {
            // Pay and "Remote" or "Hybrid" can be below the area found.
            const { card } = capture;
            for (let i = 0; cardArea && i < 6 && card.more.length < 1000; i++) {
                cardArea = cardArea.parentElement;
                const wider = text(cardArea);
                const start = wider.indexOf(card.text);
                if (start >= 0) card.more = wider.slice(start + card.text.length, start + card.text.length + 1000);
            }
            card.text = card.text.slice(0, 1500);
        }
        const team = all('h2, h3, p, span').find(element => /^meet the hiring team$/i.test(text(element)));
        for (let area = team?.parentElement, i = 0; area && i < 5; area = area.parentElement, i++) {
            const person = [...area.querySelectorAll('a[href*="/in/"]')].map(text).find(Boolean);
            if (person) { capture.contact = person.slice(0, 200); break; }
        }
        // Only on the page once the person has scrolled near it.
        const size = /\d\+?\s+employees/;
        const about = all('h2, h3, p, span').find(element => /^about the company$/i.test(text(element)));
        for (let area = about?.parentElement, i = 0; area && i < 5 && !capture.about; area = area.parentElement, i++) {
            if (size.test(text(area))) capture.about = text(area).slice(0, 600);
        }
    } else {
        capture.heading = firstText('h1');
        capture.site = all('meta[property="og:site_name"]')[0]?.getAttribute('content')?.slice(0, 200);
        capture.place = firstText('[class*="location" i]');
    }

    const target = `${appUrl}#save-job=${encodeURIComponent(JSON.stringify(capture))}`;
    // Some browsers block the new tab. Then use this one.
    if (!window.open(target, '_blank')) location.href = target;
}
