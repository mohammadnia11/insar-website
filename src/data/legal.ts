/**
 * TEMPLATES FOR LEGAL REVIEW. Not legal advice and not final. A qualified adviser in the
 * jurisdiction where SARV is registered must review, complete and approve these texts before
 * the production launch. Items in [[double brackets]] must be filled in.
 */
export const privacy = [
  ['Who we are', 'This website is operated by [[registered company name]], [[registered address]], [[registration number]] ("SARV", "we"). Contact for privacy questions: [[privacy contact email]].'],
  ['What we collect', 'When you submit the contact form we receive the details you enter (name, work email, organisation, country, your message and choices), any area-of-interest geometry you draw or upload, and technical data needed to deliver the form securely (such as IP address and time of submission, processed by our form provider and security service). We do not use advertising cookies. [[List any analytics tool, or state that none is used.]]'],
  ['Why we use it', 'To answer your request and prepare a feasibility assessment or proposal, on the basis of [[legal basis, e.g. steps at your request before entering into a contract / legitimate interest]]. We do not sell personal data or use it for unrelated marketing without your consent.'],
  ['Who processes it', 'Form submissions are handled by [[form backend / email provider]] and protected by [[spam-protection service, if used]]. Map tiles on the contact page are loaded from [[tile provider]], which receives your IP address when the map loads. [[List any other processors and their locations, and the safeguards for international transfers.]]'],
  ['How long we keep it', 'Enquiries that do not lead to a project are deleted after [[period]]. Project correspondence is kept for [[period]] in line with contractual and legal obligations.'],
  ['Your rights', 'Depending on where you live, you may have rights to access, correct, delete or restrict the use of your data, to object, and to data portability, and to complain to a supervisory authority ([[authority]]). Contact [[privacy contact email]] to exercise them.'],
  ['Changes', 'We will update this notice when our processing changes. Last updated: [[date]].'],
] as const;

export const terms = [
  ['About these terms', 'These terms govern the use of this website, operated by [[registered company name]] ("SARV"). Commissioned services are governed by a separate written agreement.'],
  ['Information on this site', 'Content is provided for general information about our services. Demonstrations marked as synthetic are models of fictional places and are not measurements. Research summaries restate peer-reviewed publications; the publications themselves are the authoritative source.'],
  ['No engineering advice', 'Nothing on this website is an engineering, geotechnical or safety assessment of any site. InSAR results depend on site conditions, data availability and processing choices, and are delivered only under a written agreement that states their limitations.'],
  ['Intellectual property', 'The SARV name, logo and website content are owned by [[registered company name]] unless stated otherwise. Third-party trademarks and mission names belong to their owners. Satellite data are used under the licences of their providers (for example, Copernicus Sentinel data under the Copernicus data policy).'],
  ['Feasibility assessments', 'A free feasibility assessment is an opinion on whether InSAR can address a question at a site, based on information available at the time. It is not a guarantee of results.'],
  ['Liability', '[[Limitation of liability clause to be drafted by the legal adviser for the applicable jurisdiction.]]'],
  ['Governing law', '[[Governing law and jurisdiction.]]'],
] as const;
