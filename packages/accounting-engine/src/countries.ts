/**
 * Country modules: what Talk2Tax supports for each country, at what level, what it does not do,
 * and where its rules come from. The directive forbids claiming compliance without a verified,
 * maintained module, so every country says plainly what level it is at:
 *
 * - FULL: the country's tax engine is built and tested here (India). Still not a substitute for
 *   professional advice; reviews outstanding are listed in its limitations.
 * - STARTER: accounting works, and standard sales-tax rates can be added as ordinary tax rates
 *   to start with. There are no returns, filings, e-invoicing, payroll or rule checks, and the
 *   rates must be confirmed by the organisation before use.
 * - ACCOUNTING_ONLY: accounting works; the country's sales tax is not modelled at all (for
 *   example United States sales tax, which is set by states and local areas).
 *
 * Rates are the standard national rates as published by each tax authority, checked when the
 * module was last reviewed (`reviewedOn`). They change; the organisation must confirm them.
 */

export const MODULE_LEVELS = ['FULL', 'STARTER', 'ACCOUNTING_ONLY'] as const;
export type ModuleLevel = (typeof MODULE_LEVELS)[number];

export const CAPABILITY_KEYS = ['ACCOUNTING', 'SALES_TAX_RATES', 'SALES_TAX_RETURNS', 'WITHHOLDING', 'E_INVOICING', 'TRANSPORT_DOCUMENTS', 'PAYROLL', 'COMPLIANCE_CALENDAR', 'INVOICE_PRESET'] as const;
export type CapabilityKey = (typeof CAPABILITY_KEYS)[number];
export const CAPABILITY_LABELS: Record<CapabilityKey, string> = {
  ACCOUNTING: 'Double-entry accounting, reports and planning',
  SALES_TAX_RATES: 'Sales tax rates',
  SALES_TAX_RETURNS: 'Sales tax returns',
  WITHHOLDING: 'Tax withheld at source',
  E_INVOICING: 'Electronic invoicing',
  TRANSPORT_DOCUMENTS: 'Transport documents',
  PAYROLL: 'Payroll calculations',
  COMPLIANCE_CALENDAR: 'Filing and payment calendar',
  INVOICE_PRESET: 'Invoice layout for the country',
};

export type CapabilityStatus = 'SUPPORTED' | 'PARTLY' | 'STARTER' | 'NOT_SUPPORTED';
export interface Capability {
  key: CapabilityKey;
  status: CapabilityStatus;
  /** What exactly is covered, or why not. */
  note: string;
}

export interface StarterRate {
  /** Unique within the country; also the name the tax rate is created with. */
  name: string;
  /** Percent, as a decimal string. */
  rate: string;
  note: string;
}

export interface CountryModule {
  code: string;
  name: string;
  currency: string;
  /** Usual first month of the financial year (1-12); the organisation can choose another. */
  fiscalYearStartMonth: number;
  level: ModuleLevel;
  /** The sales tax, as the country names it. */
  salesTaxName: string | null;
  /** The tax number's name, such as GSTIN or VAT number. */
  taxIdName: string | null;
  summary: string;
  capabilities: Capability[];
  starterRates: StarterRate[];
  limitations: string[];
  sources: { title: string; url: string }[];
  /** When the rules and rates in this module were last checked (YYYY-MM-DD). */
  reviewedOn: string;
}

const accounting: Capability = { key: 'ACCOUNTING', status: 'SUPPORTED', note: 'Ledger, sales, purchases, banking, reports, budgets, forecasts and the planning tools work in any country and currency.' };
const none = (key: CapabilityKey, note: string): Capability => ({ key, status: 'NOT_SUPPORTED', note });
const starterCaps = (tax: string, extra: Capability[] = []): Capability[] => [
  accounting,
  { key: 'SALES_TAX_RATES', status: 'STARTER', note: `Standard ${tax} rates can be added as ordinary tax rates on invoices and bills, posting to Output Tax Payable and Input Tax Receivable. No rules about which rate applies are checked.` },
  none('SALES_TAX_RETURNS', `No ${tax} return is prepared or filed.`),
  none('WITHHOLDING', 'Not modelled.'),
  none('E_INVOICING', 'Not connected to any national e-invoicing system.'),
  none('TRANSPORT_DOCUMENTS', 'Not modelled.'),
  none('PAYROLL', 'No payroll calculations for this country.'),
  none('COMPLIANCE_CALENDAR', 'No filing or payment due dates are generated.'),
  ...extra,
];

export const COUNTRY_MODULES: readonly CountryModule[] = Object.freeze([
  {
    code: 'IN',
    name: 'India',
    currency: 'INR',
    fiscalYearStartMonth: 4,
    level: 'FULL',
    salesTaxName: 'GST',
    taxIdName: 'GSTIN',
    summary: 'Built and tested here: GST with returns, TDS and TCS, payroll, e-invoicing, e-way bills and the compliance calendar.',
    capabilities: [
      accounting,
      { key: 'SALES_TAX_RATES', status: 'SUPPORTED', note: 'GST rates with CGST, SGST and IGST by place of supply, reverse charge, nil-rated, exempt and non-GST supplies.' },
      { key: 'SALES_TAX_RETURNS', status: 'SUPPORTED', note: 'GSTR-1 and GSTR-3B prepared from the books, with JSON for the GST portal; filing on the portal is done by you.' },
      { key: 'WITHHOLDING', status: 'SUPPORTED', note: 'TDS and TCS by section, thresholds and PAN rules, deposits and certificates data.' },
      { key: 'E_INVOICING', status: 'PARTLY', note: 'IRN requests through a GSP; works once your GSP credentials are added under Integrations.' },
      { key: 'TRANSPORT_DOCUMENTS', status: 'PARTLY', note: 'E-way bills through a GSP; works once your GSP credentials are added under Integrations.' },
      { key: 'PAYROLL', status: 'PARTLY', note: 'Salary, PF, ESI, professional tax and TDS on salary; not yet reviewed by a payroll professional.' },
      { key: 'COMPLIANCE_CALENDAR', status: 'SUPPORTED', note: 'GST, TDS, PF, ESI and advance tax due dates from your settings.' },
      { key: 'INVOICE_PRESET', status: 'SUPPORTED', note: 'Tax invoice layout with GSTIN, place of supply and HSN/SAC.' },
    ],
    starterRates: [],
    limitations: [
      'Payroll rules are not yet reviewed by a payroll professional; Maharashtra professional tax slabs come from a secondary source.',
      'E-invoicing and e-way bills need your own GSP account; until it is added they are prepared but not sent.',
      'Returns are prepared, not filed: filing on the GST and TRACES portals is done by you.',
      'Not professional tax advice. Rules change; check notifications and circulars that affect you.',
    ],
    sources: [
      { title: 'GST Council and CBIC: GST rates and notifications', url: 'https://cbic-gst.gov.in' },
      { title: 'GST portal: returns and e-invoice schema', url: 'https://www.gst.gov.in' },
      { title: 'Income Tax Department: TDS and TCS', url: 'https://www.incometax.gov.in' },
      { title: 'EPFO and ESIC: contribution rules', url: 'https://www.epfindia.gov.in' },
    ],
    reviewedOn: '2026-11-02',
  },
  {
    code: 'AE',
    name: 'United Arab Emirates',
    currency: 'AED',
    fiscalYearStartMonth: 1,
    level: 'STARTER',
    salesTaxName: 'VAT',
    taxIdName: 'TRN',
    summary: 'Accounting, a UAE tax invoice layout, starter VAT rates and the VAT return (VAT 201) prepared from the books. Nothing is submitted to the FTA from here, and no e-invoicing.',
    capabilities: starterCaps('VAT', [{ key: 'INVOICE_PRESET', status: 'SUPPORTED', note: 'Tax invoice layout with TRN.' }]).map((c) =>
      c.key === 'SALES_TAX_RETURNS' ? { key: c.key, status: 'PARTLY' as const, note: 'The VAT 201 boxes 1a to 1g (in the emirate the business is established in), 4, 5, 8, 9 and 11 to 14, monthly or quarterly, with corrections of earlier returns up to AED 10,000; you submit it in EmaraTax and record the submission here.' } : c,
    ),
    starterRates: [
      { name: 'VAT 5%', rate: '5', note: 'Standard rate.' },
      { name: 'VAT 0% (zero-rated)', rate: '0', note: 'Zero-rated supplies such as exports; which supplies qualify is not checked.' },
    ],
    limitations: ['The VAT 201 is not submitted to the FTA from here. Every standard-rated supply counts in the emirate the business is established in; tourist refunds, the reverse charge, imports, designated zones, the profit margin scheme, partial exemption, blocked input VAT and excise tax are not modelled.', 'Corporate tax is not modelled.', 'Not connected to the UAE e-invoicing programme.'],
    sources: [
      { title: 'Federal Tax Authority: VAT', url: 'https://tax.gov.ae' },
    ],
    reviewedOn: '2026-11-23',
  },
  {
    code: 'GB',
    name: 'United Kingdom',
    currency: 'GBP',
    fiscalYearStartMonth: 4,
    level: 'STARTER',
    salesTaxName: 'VAT',
    taxIdName: 'VAT number',
    summary: 'Accounting, a UK VAT invoice layout, starter VAT rates and the VAT return prepared from the books. Nothing is submitted to HMRC from here.',
    capabilities: starterCaps('VAT', [{ key: 'INVOICE_PRESET', status: 'SUPPORTED', note: 'VAT invoice layout with VAT number.' }]).map((c) =>
      c.key === 'SALES_TAX_RETURNS'
        ? { key: c.key, status: 'PARTLY' as const, note: 'The nine-box VAT return on the invoice basis, monthly or quarterly, with corrections of earlier returns; you submit it through Making Tax Digital software or HMRC and record the submission here.' }
        : c.key === 'WITHHOLDING'
          ? { key: c.key, status: 'PARTLY' as const, note: 'Construction Industry Scheme: subcontractor verification status, deductions from bills (labour less materials), the monthly return and deduction statements; you file the return with HMRC and record it here.' }
          : c,
    ),
    starterRates: [
      { name: 'VAT 20% (standard)', rate: '20', note: 'Standard rate.' },
      { name: 'VAT 5% (reduced)', rate: '5', note: 'Reduced rate for some goods and services; which ones qualify is not checked.' },
      { name: 'VAT 0% (zero-rated)', rate: '0', note: 'Zero-rated goods and services; which ones qualify is not checked.' },
    ],
    limitations: ['The VAT return is not submitted to HMRC: Making Tax Digital submission is not connected.', 'No flat-rate, cash, annual accounting or margin schemes, no domestic reverse charge, postponed import VAT or partial exemption, and no Northern Ireland EU trade (boxes 2, 8 and 9).', 'No PAYE payroll.', 'The CIS monthly return is not submitted to HMRC, subcontractors are not verified with HMRC from here, and the VAT domestic reverse charge for construction is not applied.'],
    sources: [
      { title: 'GOV.UK: VAT rates', url: 'https://www.gov.uk/vat-rates' },
      { title: 'HMRC: VAT Notice 700/12, how to fill in and submit your VAT return', url: 'https://www.gov.uk/guidance/how-to-fill-in-and-submit-your-vat-return-vat-notice-70012' },
      { title: 'HMRC: VAT Notice 700/45, how to correct VAT errors', url: 'https://www.gov.uk/guidance/how-to-correct-vat-errors-and-make-adjustments-or-claims-vat-notice-70045' },
      { title: 'HMRC: Construction Industry Scheme guide for contractors and subcontractors (CIS 340)', url: 'https://www.gov.uk/government/publications/construction-industry-scheme-cis-340' },
    ],
    reviewedOn: '2026-11-23',
  },
  {
    code: 'SG',
    name: 'Singapore',
    currency: 'SGD',
    fiscalYearStartMonth: 1,
    level: 'STARTER',
    salesTaxName: 'GST',
    taxIdName: 'GST registration number',
    summary: 'Accounting, a Singapore GST tax invoice layout, starter GST rates and the GST F5 return prepared from the books. Nothing is filed with IRAS from here, and no InvoiceNow.',
    capabilities: starterCaps('GST', [{ key: 'INVOICE_PRESET', status: 'SUPPORTED', note: 'GST tax invoice layout with GST registration number.' }]).map((c) =>
      c.key === 'SALES_TAX_RETURNS' ? { key: c.key, status: 'PARTLY' as const, note: 'The GST F5 boxes 1 to 8 and 13, monthly or quarterly, with corrections of earlier returns up to S$1,500 net GST; you file it in myTax Portal and record the submission here.' } : c,
    ),
    starterRates: [
      { name: 'GST 9% (standard)', rate: '9', note: 'Standard rate.' },
      { name: 'GST 0% (zero-rated)', rate: '0', note: 'Zero-rated supplies such as exports; which supplies qualify is not checked.' },
    ],
    limitations: ['The GST F5 is not filed with IRAS from here. Boxes 9 to 12 and 14 onwards (import schemes, tourist refunds, bad debt relief, pre-registration claims, reverse charge) stay 0.', 'Blocked input tax and partial exemption are not applied; no GST F7, F8 or InvoiceNow (Peppol).', 'No CPF payroll.'],
    sources: [
      { title: 'IRAS: GST rate', url: 'https://www.iras.gov.sg/taxes/goods-services-tax-(gst)' },
      { title: 'IRAS: completing the GST F5 return', url: 'https://www.iras.gov.sg/taxes/goods-services-tax-(gst)/filing-gst/filing-gst-returns' },
      { title: 'IRAS: correcting errors in GST returns', url: 'https://www.iras.gov.sg/taxes/goods-services-tax-(gst)/filing-gst/correcting-errors-made-in-gst-return' },
    ],
    reviewedOn: '2026-11-23',
  },
  {
    code: 'AU',
    name: 'Australia',
    currency: 'AUD',
    fiscalYearStartMonth: 7,
    level: 'STARTER',
    salesTaxName: 'GST',
    taxIdName: 'ABN',
    summary: 'Accounting, an Australian tax invoice layout, starter GST rates and the GST items of the BAS prepared from the books. Nothing is lodged with the ATO from here, and no Single Touch Payroll.',
    capabilities: starterCaps('GST', [{ key: 'INVOICE_PRESET', status: 'SUPPORTED', note: 'Tax invoice layout with ABN.' }]).map((c) =>
      c.key === 'SALES_TAX_RETURNS' ? { key: c.key, status: 'PARTLY' as const, note: 'The Simpler BAS GST items G1, 1A and 1B on the accruals basis, monthly or quarterly, with corrections of earlier periods up to A$10,000; you lodge the BAS with the ATO and record the lodgment here.' } : c,
    ),
    starterRates: [
      { name: 'GST 10%', rate: '10', note: 'Standard rate.' },
      { name: 'GST-free 0%', rate: '0', note: 'GST-free supplies; which ones qualify is not checked.' },
    ],
    limitations: ['The BAS is not lodged with the ATO from here; only its GST items (G1, 1A, 1B) are prepared, on the accruals basis.', 'No full GST reporting (G2 to G20), cash basis, GST instalments, PAYG withholding or instalments, fuel tax credits, wine equalisation or luxury car tax, deferred import GST or Single Touch Payroll.', 'Input tax credits are claimed on every taxable purchase; whether you hold a tax invoice is not checked.', 'No Peppol e-invoicing.'],
    sources: [
      { title: 'Australian Taxation Office: GST', url: 'https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst' },
      { title: 'ATO: Simpler BAS', url: 'https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/goods-and-services-tax-gst/simpler-bas-gst-bookkeeping-guide' },
      { title: 'ATO: due dates for lodging and paying your BAS', url: 'https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/due-dates-for-lodging-and-paying-your-bas' },
      { title: 'ATO: correcting GST errors', url: 'https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/correcting-gst-errors' },
      { title: 'ABR: format of the ABN', url: 'https://abr.business.gov.au/Help/AbnFormat' },
    ],
    reviewedOn: '2026-11-23',
  },
  {
    code: 'DE',
    name: 'Germany',
    currency: 'EUR',
    fiscalYearStartMonth: 1,
    level: 'STARTER',
    salesTaxName: 'VAT (Umsatzsteuer)',
    taxIdName: 'USt-IdNr.',
    summary: 'Accounting, an EU VAT invoice layout, starter VAT rates and the VAT advance return (Umsatzsteuer-Voranmeldung) prepared from the books. Nothing is sent through ELSTER from here, and no XRechnung.',
    capabilities: starterCaps('VAT', [{ key: 'INVOICE_PRESET', status: 'PARTLY', note: 'Generic EU VAT invoice layout; not checked against German invoice requirements.' }]).map((c) =>
      c.key === 'SALES_TAX_RETURNS' ? { key: c.key, status: 'PARTLY' as const, note: 'The VAT advance return (UStVA) Kennzahlen 81, 86, 43, 48, 66 and 83, monthly or quarterly, on the accruals basis; changes to filed periods are flagged for a corrected return. You submit it through ELSTER and record the submission here.' } : c,
    ),
    starterRates: [
      { name: 'USt 19% (standard)', rate: '19', note: 'Standard rate.' },
      { name: 'USt 7% (reduced)', rate: '7', note: 'Reduced rate for some goods and services; which ones qualify is not checked.' },
      { name: 'USt 0%', rate: '0', note: 'Tax-free supplies with input tax deduction, such as exports (Kz 43); which ones qualify is not checked. Reverse-charge supplies are not on the advance return here.' },
    ],
    limitations: ['The advance return is not sent through ELSTER, and no annual VAT return. Intra-EU supplies and acquisitions (Kz 41, 89), the reverse charge (§ 13b), the small-business rule (§ 19), cash accounting and the permanent extension are not modelled.', 'No OSS or recapitulative statement (ZM).', 'No XRechnung or ZUGFeRD e-invoices.', 'No German payroll.'],
    sources: [
      { title: 'Bundesministerium der Finanzen: Umsatzsteuer', url: 'https://www.bundesfinanzministerium.de' },
      { title: 'ELSTER: Umsatzsteuer-Voranmeldung', url: 'https://www.elster.de' },
      { title: 'Umsatzsteuergesetz § 18 (Besteuerungsverfahren)', url: 'https://www.gesetze-im-internet.de/ustg_1980/__18.html' },
    ],
    reviewedOn: '2026-11-23',
  },
  {
    code: 'CA',
    name: 'Canada',
    currency: 'CAD',
    fiscalYearStartMonth: 1,
    level: 'STARTER',
    salesTaxName: 'GST',
    taxIdName: 'Business number',
    summary: 'Accounting, starter GST and HST rates and the GST/HST return (lines 101 to 109) prepared from the books. PST and QST are not modelled, and nothing is filed with the CRA from here.',
    capabilities: starterCaps('GST', [none('INVOICE_PRESET', 'Use the generic invoice layout.')]).map((c) =>
      c.key === 'SALES_TAX_RETURNS' ? { key: c.key, status: 'PARTLY' as const, note: 'The GST/HST return lines 101 and 103 to 109 (regular method), monthly or quarterly, with input tax credits missed on earlier returns claimed within four years; you file it in My Business Account or GST/HST NETFILE and record the filing here.' } : c,
    ),
    starterRates: [
      { name: 'GST 5% (federal)', rate: '5', note: 'Federal GST, charged in provinces without HST. PST and QST are separate taxes and are not provided.' },
      { name: 'HST 13% (Ontario)', rate: '13', note: 'Harmonized sales tax in Ontario; which province a supply is made in is not checked.' },
      { name: 'HST 14% (Nova Scotia)', rate: '14', note: 'Harmonized sales tax in Nova Scotia from 1 April 2025.' },
      { name: 'HST 15% (Atlantic)', rate: '15', note: 'Harmonized sales tax in New Brunswick, Newfoundland and Labrador and Prince Edward Island.' },
      { name: 'GST 0% (zero-rated)', rate: '0', note: 'Zero-rated supplies; which ones qualify is not checked.' },
    ],
    limitations: ['PST and QST are not modelled, and the place-of-supply rules that pick the HST rate are not applied.', 'The GST/HST return is not filed with the CRA. Only the regular method: no Quick Method, no line 104 and 107 adjustments (bad debts, meals and entertainment, rebates), instalments or self-assessment, and no annual reporting period.', 'No Canadian payroll.'],
    sources: [
      { title: 'Canada Revenue Agency: GST/HST rates', url: 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/charge-collect-which-rate.html' },
      { title: 'CRA: instructions for preparing a GST/HST return', url: 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/calculate-prepare-report/instructions-preparing-return.html' },
      { title: 'CRA: input tax credits and their time limits', url: 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/calculate-prepare-report/input-tax-credit.html' },
    ],
    reviewedOn: '2026-11-23',
  },
  {
    code: 'US',
    name: 'United States',
    currency: 'USD',
    fiscalYearStartMonth: 1,
    level: 'ACCOUNTING_ONLY',
    salesTaxName: 'Sales tax',
    taxIdName: 'EIN',
    summary: 'Accounting, a US invoice layout and sales tax by state: the states you hold a permit in, economic nexus watched against each state’s threshold, and tax charged by state. Rates are set by states and local areas; no rates are suggested.',
    capabilities: [
      accounting,
      none('SALES_TAX_RATES', 'Sales tax depends on the state, county and city; no rates are suggested. Add the combined rate you charge in each state as your own tax rate and link it to the state under Tax, US sales tax.'),
      none('SALES_TAX_RETURNS', 'No state returns are prepared or filed; Tax, US sales tax shows the sales and tax by state for each filing period.'),
      none('WITHHOLDING', 'No 1099 or backup withholding.'),
      none('E_INVOICING', 'Not applicable.'),
      none('TRANSPORT_DOCUMENTS', 'Not modelled.'),
      none('PAYROLL', 'No US payroll.'),
      none('COMPLIANCE_CALENDAR', 'No filing or payment due dates are generated.'),
      { key: 'INVOICE_PRESET', status: 'SUPPORTED', note: 'US invoice layout.' },
    ],
    starterRates: [],
    limitations: ['Local (county, city and district) sales tax rates, sourcing rules, use tax and exemption certificates are not modelled.', 'Economic nexus thresholds need review by a US sales tax adviser.', 'No federal or state payroll, 1099s or income tax.'],
    sources: [{ title: 'IRS: small business and self-employed', url: 'https://www.irs.gov/businesses/small-businesses-self-employed' }],
    reviewedOn: '2026-11-05',
  },
] as CountryModule[]);

/** A country without a module of its own: accounting only. */
export function genericModule(code: string): CountryModule {
  return {
    code,
    name: code,
    currency: '',
    fiscalYearStartMonth: 1,
    level: 'ACCOUNTING_ONLY',
    salesTaxName: null,
    taxIdName: null,
    summary: 'No country module yet: accounting works, and you can add your own tax rates. Nothing about this country’s tax rules is checked.',
    capabilities: [accounting, ...CAPABILITY_KEYS.filter((k) => k !== 'ACCOUNTING').map((k) => none(k, 'No country module yet.'))],
    starterRates: [],
    limitations: ['No country module: no tax rules, returns, payroll or due dates for this country.'],
    sources: [],
    reviewedOn: '',
  };
}

export function countryModule(code: string): CountryModule {
  return COUNTRY_MODULES.find((m) => m.code === code) ?? genericModule(code);
}

/** Whether a capability is usable in this country (fully or partly), for showing or hiding its pages. */
export function countrySupports(code: string, key: CapabilityKey): boolean {
  const c = countryModule(code).capabilities.find((x) => x.key === key);
  return !!c && (c.status === 'SUPPORTED' || c.status === 'PARTLY');
}

/**
 * Which starter rates to create: those not already present by name. Returns the ones to add and
 * the ones skipped, with why.
 */
export function plannedStarterRates(code: string, existingNames: readonly string[], chosen?: readonly string[]) {
  const m = countryModule(code);
  if (m.level !== 'STARTER') return { add: [] as StarterRate[], skipped: [] as { name: string; reason: string }[], refused: m.level === 'FULL' ? `${m.name} has its own tax engine; set up ${m.salesTaxName} in its settings instead.` : `${m.name} has no starter rates.` };
  const have = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  const pick = chosen ? m.starterRates.filter((r) => chosen.includes(r.name)) : m.starterRates;
  const unknown = (chosen ?? []).filter((c) => !m.starterRates.some((r) => r.name === c));
  const add: StarterRate[] = [];
  const skipped: { name: string; reason: string }[] = unknown.map((name) => ({ name, reason: 'Not a starter rate for this country' }));
  for (const r of pick) (have.has(r.name.toLowerCase()) ? skipped.push({ name: r.name, reason: 'A tax rate with this name already exists' }) : add.push(r));
  return { add, skipped, refused: null as string | null };
}
