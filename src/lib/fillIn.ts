import type { Company, Job } from '../types';
import type { CapturedJob } from './capture';
import { inferCategories } from './categories';
import { NO_CATEGORY } from './constants';

interface Known {
    jobs: Job[];
    companies: Company[];
    categories: string[];
    deletedCategories: string[];
}

const simplify = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Adds what the person's own data says about a job found elsewhere: how they write the company, its categories, and its fit level. */
export function fillIn({ industry, ...details }: CapturedJob, known: Known) {
    const names = [...known.companies.map(c => c.name), ...known.jobs.map(job => job.company)];
    const company = (details.company && names.find(name => simplify(name) === simplify(details.company))) || details.company;
    const match = known.companies.find(c => c.name === company);
    const own = match?.categories.filter(c => c !== NO_CATEGORY) ?? [];
    const categories = own.length > 0 ? own : inferCategories({ role: details.role, industry }, known.categories, known.deletedCategories);
    return {
        job: { ...details, company, fitLevel: match?.fitLevel ?? null, categories },
        // Only worth offering when nothing else fits.
        suggestedCategory: categories.length === 0 && industry ? industry : undefined,
    };
}
