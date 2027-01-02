/** Ready-made categories, and working out which ones a job belongs to. */
import { NO_CATEGORY } from './constants';

interface PoolCategory {
    name: string;
    color: string;
    /** Words in the company's industry that mean it belongs here. Most come from LinkedIn's list of industries. */
    industries: string[];
    /** Words in a job title that do. Only for fields that say more about the job than the company does. */
    titles?: string[];
}

/** A category from here becomes one of the person's own when they first use it. For an industry, the first match wins, so specific ones go first. */
export const CATEGORY_POOL: PoolCategory[] = [
    { name: 'AI & Data', color: '#8b5cf6', industries: ['ai', 'artificial intelligence', 'machine learning', 'data infrastructure', 'data and analytics', 'business intelligence'], titles: ['ai', 'ml', 'llm', 'genai', 'artificial intelligence', 'machine learning', 'data scientist', 'data science', 'data engineer'] },
    { name: 'Cybersecurity', color: '#dc2626', industries: ['network security', 'cybersecurity', 'cyber security', 'information security'], titles: ['cybersecurity', 'cyber security', 'information security', 'security engineer', 'application security'] },
    { name: 'Games', color: '#d946ef', industries: ['computer games', 'video games', 'mobile gaming apps', 'gaming', 'games'] },
    { name: 'Finance', color: '#059669', industries: ['financial services', 'finance', 'fintech', 'banking', 'investment banking', 'investment management', 'capital markets', 'venture capital', 'private equity', 'insurance', 'accounting', 'credit intermediation', 'payments'] },
    { name: 'Biotech & Pharma', color: '#14b8a6', industries: ['biotechnology', 'biotechnology research', 'biotech', 'pharmaceutical', 'pharmaceuticals', 'life sciences'] },
    { name: 'Healthcare', color: '#ec4899', industries: ['health care', 'healthcare', 'hospitals', 'medical', 'medical practices', 'mental health care', 'wellness', 'health and human services', 'veterinary services', 'physicians'] },
    { name: 'Education', color: '#eab308', industries: ['education', 'higher education', 'e learning', 'edtech', 'schools', 'professional training and coaching'] },
    { name: 'Aerospace & Defense', color: '#475569', industries: ['aviation and aerospace', 'aerospace', 'defense', 'defense and space manufacturing', 'space research and technology', 'armed forces'] },
    { name: 'Energy & Climate', color: '#65a30d', industries: ['oil and gas', 'renewable energy', 'energy', 'utilities', 'environmental services', 'climate', 'solar electric power generation', 'electric power generation', 'mining'] },
    { name: 'Travel & Hospitality', color: '#0ea5e9', industries: ['hospitality', 'travel', 'travel arrangements', 'tourism', 'airlines and aviation', 'restaurants', 'hotels and motels', 'food and beverage services', 'events services'] },
    { name: 'Transportation & Logistics', color: '#b45309', industries: ['transportation', 'logistics', 'supply chain', 'truck transportation', 'freight and package transportation', 'warehousing and storage', 'maritime transportation', 'ground passenger transportation'] },
    { name: 'Real Estate & Construction', color: '#a16207', industries: ['real estate', 'construction', 'architecture and planning', 'civil engineering', 'building materials'] },
    { name: 'Retail & Consumer', color: '#f97316', industries: ['retail', 'e commerce', 'ecommerce', 'consumer goods', 'consumer services', 'fashion', 'apparel and fashion', 'food and beverage manufacturing', 'personal care product manufacturing', 'sporting goods', 'wholesale'] },
    { name: 'Media & Entertainment', color: '#e11d48', industries: ['entertainment', 'entertainment providers', 'media', 'online audio and video media', 'broadcast media production and distribution', 'book and periodical publishing', 'newspaper publishing', 'publishing', 'musicians', 'music', 'movies videos and sound', 'spectator sports', 'social networking platforms'] },
    { name: 'Marketing & Design', color: '#db2777', industries: ['advertising services', 'advertising', 'marketing services', 'public relations and communications services', 'design services', 'graphic design', 'market research'] },
    { name: 'Government', color: '#1d4ed8', industries: ['government administration', 'government', 'government relations services', 'public policy', 'public safety', 'law enforcement', 'international affairs'] },
    { name: 'Nonprofit', color: '#22c55e', industries: ['non profit organizations', 'non profit organization management', 'nonprofit', 'philanthropic fundraising services', 'civic and social organizations', 'religious institutions', 'museums'] },
    { name: 'Telecom', color: '#0891b2', industries: ['telecommunications', 'wireless services'] },
    { name: 'Manufacturing & Hardware', color: '#78716c', industries: ['manufacturing', 'hardware', 'semiconductors', 'consumer electronics', 'robotics', 'robotics engineering', 'automotive', 'industrial automation', 'machinery'] },
    { name: 'Software', color: '#3b82f6', industries: ['software', 'software development', 'saas', 'technology information and internet', 'technology information and media', 'internet', 'internet publishing', 'it services and it consulting', 'information technology', 'information technology and services', 'computer software', 'mobile computing software products', 'cloud computing', 'data security software products'] },
    { name: 'Consulting & Services', color: '#6366f1', industries: ['consulting', 'business consulting and services', 'management consulting', 'professional services', 'law practice', 'legal services', 'staffing and recruiting', 'human resources', 'human resources services', 'outsourcing and offshoring consulting'] },
];

const words = (text: string) => ` ${text.toLowerCase().replaceAll('&', ' and ').replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim()} `;
const mentions = (text: string, phrase: string) => words(phrase).trim() !== '' && words(text).includes(words(phrase));

/**
 * Chooses categories for a job from its title and the company's industry: the person's own that are named there,
 * then ones from the pool. Ones they deleted from the pool stay gone.
 */
export function inferCategories({ role, industry }: { role: string; industry: string }, own: string[], deleted: string[]): string[] {
    const usable = own.filter(category => category !== NO_CATEGORY);
    const matched = usable.filter(category => mentions(role, category) || mentions(industry, category));
    const pool = CATEGORY_POOL.filter(({ name }) => !deleted.includes(name));
    const byTitle = pool.filter(({ titles = [] }) => titles.some(title => mentions(role, title)));
    // One of their own already covers the industry, perhaps under another name.
    const isCovered = usable.some(category => mentions(industry, category));
    const byIndustry = isCovered ? undefined : pool.find(({ industries }) => industries.some(name => mentions(industry, name)));
    return [...new Set([...matched, ...byTitle.map(c => c.name), ...(byIndustry ? [byIndustry.name] : [])])];
}
