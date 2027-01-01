const fs = require('fs');
const path = require('path');

// Public read-only endpoint. This URL is already used by the career page.
const API_URL = process.env.RAVEONE_API_URL || 'https://script.google.com/macros/s/AKfycbzHpS-q_JCBH9nNpaqfQMs74MqL6QEJfAJknq1U-OuPjpgC8bJaew1KVPZx66XFfSPe/exec';
const CAREER_BASE_URL = (process.env.CAREER_BASE_URL || 'https://jobs.raveone.in/').replace(/\/?$/, '/');
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function slug(id) { return encodeURIComponent(String(id)).replace(/%/g, '-'); }
function plainToHtml(s) {
  // Job descriptions may be plain text. Preserve paragraph breaks and escape markup.
  return String(s || '').split(/\r?\n\s*\r?\n/).map(p => `<p>${esc(p).replace(/\r?\n/g,'<br>')}</p>`).join('');
}
function jsonLdDescription(s) { return plainToHtml(s); }
function salaryText(j) {
  if (j.minSalary === '' && j.maxSalary === '') return '';
  const min = j.minSalary !== '' ? Number(j.minSalary).toLocaleString('en-IN') : '';
  const max = j.maxSalary !== '' ? Number(j.maxSalary).toLocaleString('en-IN') : '';
  return `${j.currency || 'INR'} ${min && max ? `${min} – ${max}` : (min || max)} / ${(j.salaryUnit || 'YEAR').toLowerCase()}`;
}
function detail(label, value) {
  if (value === '' || value === null || value === undefined) return '';
  return `<div class="item"><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`;
}
function schemaFor(j, canonical) {
  const employer = j.companyIsPublic && j.company ? j.company : 'confidential';
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: j.title,
    description: jsonLdDescription(j.description),
    datePosted: j.postedDate,
    hiringOrganization: {'@type':'Organization', name: employer},
    identifier: {'@type':'PropertyValue', name:'Raveone Consultants', value:String(j.id)},
    employmentType: j.employmentType || 'FULL_TIME',
    url: canonical,
    directApply: true
  };
  if (j.validThrough) schema.validThrough = j.validThrough;
  if (j.industry) schema.industry = j.industry;
  if (j.positions !== '' && j.positions !== null) schema.totalJobOpenings = Number(j.positions);
  if (j.education) schema.educationRequirements = j.education;
  if (j.requirements) schema.qualifications = j.requirements;
  if (j.skills) schema.skills = j.skills;
  if (j.benefits) schema.jobBenefits = j.benefits;
  if (j.addressLocality || j.country) {
    schema.jobLocation = {'@type':'Place','address':{'@type':'PostalAddress',
      addressLocality:j.addressLocality || j.location,
      addressRegion:j.addressRegion || undefined,
      postalCode:j.postalCode || undefined,
      addressCountry:j.country || 'IN'}};
  }
  if (j.minSalary !== '' || j.maxSalary !== '') {
    const value = {'@type':'QuantitativeValue', unitText:j.salaryUnit || 'YEAR'};
    if (j.minSalary !== '') value.minValue = Number(j.minSalary);
    if (j.maxSalary !== '') value.maxValue = Number(j.maxSalary);
    schema.baseSalary = {'@type':'MonetaryAmount', currency:j.currency || 'INR', value};
  }
  return schema;
}
function pageFor(j) {
  const canonical = `${CAREER_BASE_URL}jobs/${slug(j.id)}/`;
  const applyUrl = `${CAREER_BASE_URL}?job=${encodeURIComponent(j.id)}&apply=1`;
  const employer = j.companyIsPublic && j.company
  ? j.company
  : 'Confidential Client';
  const schema = schemaFor(j, canonical);
  const details = [
    detail('Job reference', j.id), detail('Company', employer), detail('Location', j.location),
    detail('Category', j.category === 'Blue Collar' ? 'Skilled & Operations' : 'Professional Roles'),
    detail('Employment type', j.employmentType), detail('Minimum experience', j.minExperience),
    detail('Maximum experience', j.maxExperience), detail('Salary range', salaryText(j)),
    detail('Education', j.education), detail('Skills', j.skills), detail('Industry', j.industry),
    detail('Number of positions', j.positions), detail('Posted date', j.postedDate),
    detail('Apply before', j.validThrough), detail('Address locality', j.addressLocality),
    detail('Address region', j.addressRegion), detail('Postal code', j.postalCode),
    detail('Country', j.country), detail('Benefits', j.benefits)
  ].filter(Boolean).join('');
  const description = plainToHtml(j.description);
  const requirements = j.requirements ? `<section><h2>Requirements &amp; Qualifications</h2><p>${esc(j.requirements).replace(/\r?\n/g,'<br>')}</p></section>` : '';
  const skills = j.skills ? `<section><h2>Skills</h2><p>${esc(j.skills)}</p></section>` : '';
  const education = j.education ? `<section><h2>Education</h2><p>${esc(j.education)}</p></section>` : '';
  const benefits = j.benefits ? `<section><h2>Benefits</h2><p>${esc(j.benefits)}</p></section>` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(j.title)} at ${esc(employer)} | Raveone Careers</title>
<meta name="description" content="${esc(`${j.title} - ${j.location}. ${String(j.description || '').slice(0,145)}`)}">
<link rel="canonical" href="${esc(canonical)}"><meta name="robots" content="index,follow">
<script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script>
<style>
:root{--navy:#102a43;--blue:#1769aa;--ink:#172b4d;--muted:#65758b;--line:#e4eaf1;--bg:#f4f7fb}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.65 Inter,system-ui,Arial,sans-serif}.top{background:linear-gradient(115deg,#0d2238,#176a83);color:#fff;padding:22px max(22px,calc((100% - 1040px)/2))}.brand{font-weight:800;letter-spacing:.08em;font-size:13px}.wrap{max-width:1040px;margin:32px auto;padding:0 20px}.back{color:#fff;text-decoration:none;font-size:13px}.panel{background:#fff;border:1px solid var(--line);border-radius:18px;padding:clamp(22px,4vw,38px);box-shadow:0 14px 38px #102a4310}.tag{display:inline-block;padding:5px 10px;border-radius:99px;background:#edf5fa;color:#20577d;font-size:11px;font-weight:800}.ref{float:right;color:#8997a8;font-size:12px}h1{font-size:clamp(30px,4vw,42px);line-height:1.15;letter-spacing:-.035em;margin:18px 0 5px}.company{font-size:17px;font-weight:750;color:#31536f}.loc{color:var(--muted);font-size:14px;margin:8px 0 22px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:22px 0}.item{background:#f6f8fb;border:1px solid #edf0f4;border-radius:10px;padding:11px 13px}.item small{display:block;color:#748399;font-size:10px;text-transform:uppercase;letter-spacing:.06em;font-weight:800}.item strong{display:block;font-size:13px;margin-top:3px;overflow-wrap:anywhere}section{margin:24px 0;color:#34465c}section h2{font-size:18px;color:var(--ink)}.actions{display:flex;gap:10px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:22px;margin-top:28px}.btn{display:inline-block;background:var(--blue);color:#fff;text-decoration:none;padding:12px 18px;border-radius:9px;font-weight:750;font-size:13px}.btn.secondary{background:#eef3f7;color:#29445e}footer{text-align:center;color:#8491a1;font-size:12px;padding:30px}@media(max-width:650px){.grid{grid-template-columns:1fr 1fr}.wrap{margin:18px auto;padding:0 12px}.panel{padding:20px}}@media(max-width:420px){.grid{grid-template-columns:1fr}}
</style></head><body><header class="top"><div class="brand">RAVEONE CONSULTANTS</div></header>
<main class="wrap"><article class="panel"><a class="tag" href="${esc(CAREER_BASE_URL)}">${esc(j.category === 'Blue Collar' ? 'Skilled & Operations' : 'Professional Roles')}</a><span class="ref">${esc(j.id)}</span>
<h1>${esc(j.title)}</h1><div class="company">${esc(employer)}</div><div class="loc">${esc(j.location)} · ${esc(j.employmentType || 'FULL_TIME')}</div>
<div class="grid">${details}</div><section><h2>Job Description</h2>${description}</section>${requirements}${skills}${education}${benefits}
<div class="actions"><a class="btn" href="${esc(applyUrl)}">Apply for this position</a><a class="btn secondary" href="${esc(CAREER_BASE_URL)}">View all opportunities</a></div></article></main><footer>© ${new Date().getFullYear()} Raveone Consultants</footer></body></html>`;
}

async function main() {
  fs.rmSync(DIST, {recursive:true, force:true});
  fs.mkdirSync(DIST, {recursive:true});
  fs.copyFileSync(path.join(ROOT,'index.html'), path.join(DIST,'index.html'));
  const response = await fetch(`${API_URL}?action=jobs`);
  if (!response.ok) throw new Error(`Jobs API returned HTTP ${response.status}`);
  const payload = await response.json();
  if (!payload.ok) throw new Error(payload.error || 'Jobs API returned an error.');
  const jobs = payload.jobs || [];
  const urls = [];
  for (const job of jobs) {
    const folder = path.join(DIST,'jobs',slug(job.id));
    fs.mkdirSync(folder,{recursive:true});
    fs.writeFileSync(path.join(folder,'index.html'),pageFor(job),'utf8');
    urls.push(`${CAREER_BASE_URL}jobs/${slug(job.id)}/`);
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u=>`  <url><loc>${esc(u)}</loc><lastmod>${new Date().toISOString().slice(0,10)}</lastmod></url>`).join('\n')}\n</urlset>`;
  fs.writeFileSync(path.join(DIST,'job-sitemap.xml'),xml,'utf8');
  fs.writeFileSync(path.join(DIST,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${CAREER_BASE_URL}job-sitemap.xml\n`,'utf8');
  console.log(`Generated ${jobs.length} static job pages.`);
}
main().catch(err=>{console.error(err);process.exit(1);});
