import { APP_CONFIG } from '../lib/constants';
import { GitHubIcon, PayPalIcon } from './Brands';
import { ExternalLink } from './Common';

export const Footer = () => {
    const { GITHUB, PAYPAL, PERSONAL } = APP_CONFIG.URLS;
    return (
        <footer className="footer">
            <div className="footer-content">
                <div className="footer-text">Built by a job seeker, for job seekers, shared freely. v{APP_CONFIG.VERSION}</div>
                <div className="footer-links">
                    {PAYPAL && <ExternalLink href={PAYPAL} className="footer-link"><PayPalIcon className="footer-icon" /> Thank me</ExternalLink>}
                    {GITHUB && <ExternalLink href={`${GITHUB}/commits/main/`} className="footer-link"><GitHubIcon className="footer-icon" /> Change log</ExternalLink>}
                    {PERSONAL && <ExternalLink href={PERSONAL} className="footer-link"><img src={`${import.meta.env.BASE_URL}ico_about.svg`} className="footer-icon s407" style={{ width: '24px', height: '24px' }} alt="" /> About Me</ExternalLink>}
                </div>
            </div>
        </footer>
    );
};
