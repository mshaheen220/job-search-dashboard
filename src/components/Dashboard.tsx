import { Video } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useIsPhone } from '../hooks/useMediaQuery';
import { getClosureReasons, getDailyActivity, getMonthlyActivity, getMostResponsiveCompany, getOverview, getPipeline, getProgressionOfResponded } from '../lib/analytics';
import type { ActivityPoint } from '../lib/analytics';
import { STATUSES } from '../lib/constants';
import { compareDates } from '../lib/dates';
import type { Interview, Job } from '../types';
import { ActivityChart, ChartCard, FunnelChart, PieChart } from './Charts';
import { ExternalLink, FormatIcon, StatusBadge } from './Common';
import { NeedsAttention } from './NeedsAttention';
import { ListCard } from './Table';

const headingStyle = { fontSize: '0.8rem', color: 'var(--text-tertiary)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 600 } as const;
const linkButtonStyle = { background: 'none', border: 'none', color: 'var(--accent-primary)', cursor: 'pointer', textDecoration: 'underline', padding: 0, fontSize: 'inherit', textAlign: 'left' } as const;

const Metric = ({ label, value, detail, color = 'var(--text-primary)' }: { label: string; value: string | number; detail: string; color?: string }) => (
    <div className="metric rounded-2xl border border-solid border-(--border-primary) bg-(--bg-secondary) p-5 max-md:p-3">
        <div className="text-sm text-(--text-secondary)">{label}</div>
        <div className="metric-value my-1 text-3xl font-bold max-md:text-2xl" style={{ color }}>{value}</div>
        <div className="text-xs text-(--text-secondary)">{detail}</div>
    </div>
);

const KeyMetrics = ({ overview }: { overview: ReturnType<typeof getOverview> }) => (
    <div className="mb-8 grid grid-cols-2 gap-4 max-md:gap-2 md:grid-cols-3 xl:grid-cols-6">
        <Metric label="Total applications" value={overview.totalApplications} detail={`${overview.thisMonth} this month`} />
        <Metric label="Callback rate" value={`${overview.responseRate.percentage}%`} detail={`${overview.responseRate.count} engagements`} color="var(--success-text)" />
        <Metric label="Interview rate" value={`${overview.interviewRate.percentage}%`} detail={`${overview.interviewRate.count} reached interviews`} color="var(--accent-primary)" />
        <Metric label="Active pipeline" value={overview.idle + overview.inProgress} detail={`${overview.idle} idle · ${overview.inProgress} in progress`} />
        <Metric label="Offers" value={overview.offerRate.count} detail={`${overview.offerRate.percentage}% of applications`} color="var(--warning-text)" />
        <Metric label="This week" value={overview.thisWeek} detail="applications submitted" />
    </div>
);

const Insights = ({ jobs, waitingOver60Days }: { jobs: Job[]; waitingOver60Days: number }) => {
    const company = useMemo(() => getMostResponsiveCompany(jobs), [jobs]);
    const insights = [
        waitingOver60Days > 0 && { type: 'warning', icon: '⚠', title: 'Stale Applications', description: `${waitingOver60Days} applications have been waiting 60+ days. Consider following up or marking as closed.` },
        company && company.responseRate > 50 && { type: 'success', icon: '✓', title: 'Responsive Companies', description: `${company.name} has a ${company.responseRate}% response rate from your ${company.total} applications. Consider applying to more roles there.` },
    ].filter(insight => !!insight);
    if (insights.length === 0) return null;
    return (
        <div className="insights-panel">
            <h3>Insights & recommendations</h3>
            <div className="insights-list">
                {insights.map(insight => (
                    <div key={insight.title} className={`insight-item insight-${insight.type}`}>
                        <div className="insight-icon" aria-hidden="true">{insight.icon}</div>
                        <div className="insight-content"><div className="insight-title">{insight.title}</div><div className="insight-description">{insight.description}</div></div>
                    </div>
                ))}
            </div>
        </div>
    );
};

interface InterviewHandlers {
    onEditJob: (jobId: string) => void;
    onOpenInterview: (interviewId: string, company: string) => void;
}

type UpcomingInterview = { interview: Interview; job: Job };

const InterviewList = ({ upcoming, onOpenInterview }: { upcoming: UpcomingInterview[] } & Pick<InterviewHandlers, 'onOpenInterview'>) => (
    <section className="mb-8" aria-label="Upcoming interviews">
        <h3 style={headingStyle}>Upcoming interviews</h3>
        <ul className="flex list-none flex-col gap-3">
            {upcoming.map(({ interview, job }) => (
                <ListCard key={interview.id}>
                    <button onClick={() => onOpenInterview(interview.id, job.company)} className="block w-full cursor-pointer border-none bg-transparent text-left text-(--text-primary)">
                        <strong className="block text-base">{new Date(interview.date).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</strong>
                        <span className="mt-1 block text-sm">{job.company}: {job.role}</span>
                        <span className="mt-1 block text-sm text-(--text-secondary)">{interview.type} · {interview.format}</span>
                    </button>
                    {interview.connectionDetails.startsWith('http') && <ExternalLink href={interview.connectionDetails} className="btn btn-sm mt-3 inline-flex items-center gap-2 no-underline"><Video /> Join meeting</ExternalLink>}
                </ListCard>
            ))}
        </ul>
    </section>
);

const UpcomingInterviews = ({ jobs, onEditJob, onOpenInterview }: { jobs: Job[] } & InterviewHandlers) => {
    const upcoming = jobs
        .flatMap(job => job.interviews.map(interview => ({ interview, job })))
        .filter(({ interview }) => interview.date && new Date(interview.date) >= new Date())
        .sort((a, b) => compareDates(a.interview.date, b.interview.date))
        .slice(0, 5);
    const isPhone = useIsPhone();
    if (upcoming.length === 0) return null;
    if (isPhone) return <InterviewList upcoming={upcoming} onOpenInterview={onOpenInterview} />;

    return (
        <div className="stat-card" style={{ marginBottom: '2rem' }}>
            <h3 style={headingStyle}>Upcoming Interviews</h3>
            <div className="table-container" style={{ border: 'none', background: 'transparent', boxShadow: 'none' }}>
                <table className="table">
                    <thead><tr><th><span className="sr-only">Format</span></th><th>Date</th><th>Time</th><th>Company</th><th>Role</th><th>Type</th><th><span className="sr-only">Meeting link</span></th></tr></thead>
                    <tbody>
                        {upcoming.map(({ interview, job }) => {
                            const date = new Date(interview.date);
                            return (
                                <tr key={interview.id}>
                                    <td><FormatIcon format={interview.format} size="1.2em" /></td>
                                    <td><button onClick={() => onOpenInterview(interview.id, job.company)} style={linkButtonStyle}>{date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</button></td>
                                    <td>{date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</td>
                                    <td><strong>{job.company}</strong></td>
                                    <td><button onClick={() => onEditJob(job.id)} style={linkButtonStyle}>{job.role}</button></td>
                                    <td>{interview.type}</td>
                                    <td>
                                        {interview.connectionDetails.startsWith('http') && (
                                            <a href={interview.connectionDetails} target="_blank" rel="noopener noreferrer" title="Join Meeting" aria-label="Join Meeting" style={{ color: 'var(--accent-primary)', textDecoration: 'none', fontSize: '1.2rem' }}><Video /></a>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

const TIME_RANGES = { past30: 'Past 30 days', past12months: 'Past 12 months', thisYear: 'This Year', lastYear: 'Last Year', all: 'All time' };
type TimeRange = keyof typeof TIME_RANGES;

function getActivity(jobs: Job[], range: TimeRange): ActivityPoint[] {
    const now = new Date();
    const year = now.getFullYear();
    switch (range) {
        case 'past30': {
            const daily = getDailyActivity(jobs, 30);
            return daily.some(day => day.applications || day.followUps) ? daily : [];
        }
        case 'past12months': return getMonthlyActivity(jobs, new Date(year - 1, now.getMonth(), now.getDate()));
        case 'thisYear': return getMonthlyActivity(jobs, new Date(year, 0, 1));
        case 'lastYear': return getMonthlyActivity(jobs, new Date(year - 1, 0, 1), new Date(year - 1, 11, 31));
        case 'all': return getMonthlyActivity(jobs);
    }
}

const Activity = ({ jobs }: { jobs: Job[] }) => {
    const [range, setRange] = useState<TimeRange>('all');
    const activity = useMemo(() => getActivity(jobs, range), [jobs, range]);
    return (
        <ChartCard title="Applications & response activity">
            <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                {(Object.keys(TIME_RANGES) as TimeRange[]).map(option => {
                    const isActive = option === range;
                    return (
                        <button key={option} aria-pressed={isActive} onClick={() => setRange(option)} style={{
                            padding: '0.4rem 0.8rem', fontSize: '0.85rem', borderRadius: '6px', cursor: 'pointer', transition: 'all 0.2s',
                            border: isActive ? '2px solid var(--accent-primary)' : '1px solid var(--border-primary)',
                            background: isActive ? 'var(--accent-strong)' : 'var(--bg-tertiary)',
                            color: isActive ? 'white' : 'var(--text-primary)',
                            fontWeight: isActive ? 600 : 500,
                        }}>{TIME_RANGES[option]}</button>
                    );
                })}
            </div>
            {activity.length === 0
                ? <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>No data available for this time range</div>
                : <ActivityChart data={activity} />}
        </ChartCard>
    );
};

const Statuses = ({ jobs }: { jobs: Job[] }) => (
    <div className="stat-card">
        <h3 style={headingStyle}>Application statuses</h3>
        <div className="table-container" style={{ border: 'none', background: 'transparent' }}>
            <table className="table">
                <thead><tr><th>Status</th><th>Count</th><th>Percentage</th></tr></thead>
                <tbody>
                    {STATUSES.map(status => {
                        const count = jobs.filter(j => j.status === status).length;
                        return <tr key={status}><td><StatusBadge status={status} /></td><td><strong>{count}</strong></td><td>{jobs.length > 0 ? Math.round((count / jobs.length) * 100) : 0}%</td></tr>;
                    })}
                </tbody>
            </table>
        </div>
    </div>
);

interface DashboardProps extends InterviewHandlers {
    jobs: Job[];
    onViewJob: (job: Job) => void;
    onQuickChange: (job: Job, message: string) => void;
}

export const Dashboard = ({ jobs, onViewJob, onQuickChange, ...handlers }: DashboardProps) => {
    const { overview, pipeline, closures, progression } = useMemo(() => ({
        overview: getOverview(jobs),
        pipeline: getPipeline(jobs),
        closures: getClosureReasons(jobs),
        progression: getProgressionOfResponded(jobs),
    }), [jobs]);
    const isPhone = useIsPhone();
    const [showCharts, setShowCharts] = useState(false);
    const metrics = <KeyMetrics overview={overview} />;
    const attention = <NeedsAttention jobs={jobs} onView={onViewJob} onChange={onQuickChange} />;
    const interviews = <UpcomingInterviews jobs={jobs} {...handlers} />;

    return (
        <div className="analytics-dashboard">
            <h1 className="sr-only">Dashboard</h1>
            {/* On a phone, what's next comes before the numbers, and the charts wait to be asked for. */}
            {isPhone ? <>{interviews}{attention}{metrics}</> : <>{metrics}{attention}{interviews}</>}
            {isPhone && <button className="btn btn-secondary mb-8 w-full justify-center" aria-expanded={showCharts} onClick={() => setShowCharts(!showCharts)}>{showCharts ? 'Hide charts' : 'Show charts'}</button>}
            {(!isPhone || showCharts) && (
                <div className="charts-section">
                    <div className="chart-large"><Activity jobs={jobs} /></div>
                    <div className="chart-row">
                        <div className="chart-medium"><ChartCard title="Active pipeline status"><FunnelChart data={pipeline} /></ChartCard></div>
                        <div className="chart-medium"><ChartCard title="Closure reasons"><PieChart label="Closure reasons" data={closures} /></ChartCard></div>
                    </div>
                    <div className="chart-row">
                        <div className="chart-medium"><ChartCard title="Responses by progression"><PieChart label="Responses by progression" data={progression} /></ChartCard></div>
                        <div className="chart-medium"><Statuses jobs={jobs} /></div>
                    </div>
                </div>
            )}
            <Insights jobs={jobs} waitingOver60Days={overview.waitingOver60Days} />
        </div>
    );
};
