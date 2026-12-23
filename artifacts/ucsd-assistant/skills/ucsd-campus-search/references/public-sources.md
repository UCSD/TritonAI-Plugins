# UCSD Public Sources & Browser Search Routes

## Source selection

- **Staff procedures, purchasing, and travel:** Blink and public Services & Support knowledge
  articles (`ucsd.search_public_kb` with `portal: "services"` or `"its"`). Distinguish process
  instructions from governing policy.
- **Campus policy:** UCSD policy collection and UCOP policy sources; verify effective dates,
  applicability, and superseded versions.
- **Student programs, academic requirements, and dates:** Current General Catalog, TritonLink,
  Admissions, and the relevant college or department. Check the academic year; student-specific
  advising uses the responsible advisor or Virtual Advising Center.
- **Other campus services:** Select the site owner via `ucsd.list_sources` (its public-site
  mappings reflect the published UCSD Assistant collection, not proof of the deployed Onyx corpus).

## Public browser search routes (when native web search is unavailable)

Verified October 22, 2026 (URL-encode `QUERY` and open without credentials):

- **Services & Support:** `https://support.ucsd.edu/services?id=search&spa=1&q=QUERY`
- **IT knowledge:** `https://support.ucsd.edu/its?id=search&spa=1&q=QUERY`
- **UCOP policies:** `https://policy.ucop.edu/advanced-search.html?action=search&op=results&lookup=1&keywords=QUERY`

Notes:

- Keep the original article URLs returned by `ucsd.search_public_kb` (it builds links from verified
  KB numbers). The old `id=kb_search&query=...` route can trigger SSO.
- The anonymous search interface is observed rather than a published API; if it changes or denies
  access, fall back to the public browser route without credentials.
- Campus Google search is JavaScript-rendered—open its Google CSE URL directly and read organic
  results and original pages (ignore any embedded TritonGPT AI overview).
- `ucsd.read_page` sends no credentials and executes no scripts; public ServiceNow articles
  typically require a browser even though `ucsd.search_public_kb` works directly.
