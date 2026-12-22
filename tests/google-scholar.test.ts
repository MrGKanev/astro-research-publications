import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchGoogleScholar } from '../src/sources/google-scholar.js';

afterEach(() => vi.unstubAllGlobals());

const row = (title: string) => `<tr class="gsc_a_tr"><td><a class="gsc_a_at" href="/citations?view=1">${title}</a><div class="gs_gray">Ada Lovelace, Alan Turing</div><div class="gs_gray">Journal &amp; Review</div></td><td class="gsc_a_c"><a href="/citations?cites=1">12</a></td><td class="gsc_a_y"><span>2024</span></td></tr>`;
const profile = (rows: string, more = false) => `<html><div id="gsc_prf_in">Ada &amp; Alan</div><table id="gsc_a_b">${rows}</table><button id="gsc_bpf_more" ${more ? '' : 'disabled'}>More</button><table id="gsc_rsb_st"><thead><tr><th></th><th>All</th><th>Since 2020</th></tr></thead><tbody><tr><td>Citations</td><td>12</td><td>8</td></tr><tr><td>h-index</td><td>4</td><td>3</td></tr><tr><td>i10-index</td><td>2</td><td>1</td></tr></tbody></table><span class="gsc_g_t">2024</span><div class="gsc_g_a"><span class="gsc_g_al">7</span></div><div class="gsc_rsb_a_desc"><a href="/citations?user=co">Co Author</a><div class="gsc_rsb_a_ext">University Verified email at example.org</div></div></html>`;

describe('Google Scholar HTML', () => {
  it('extracts profile, publications, statistics and decoded text', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(profile(row('A &amp; B')))));
    const result = await fetchGoogleScholar('profile');
    expect(result.profileName).toBe('Ada & Alan');
    expect(result.publications).toMatchObject([{ title: 'A & B', authors: ['Ada Lovelace', 'Alan Turing'], venue: 'Journal & Review', year: 2024, citations: 12, scholarUrl: 'https://scholar.google.com/citations?view=1', citationsUrl: 'https://scholar.google.com/citations?cites=1' }]);
    expect(result.stats).toEqual({ totalCitations: 12, totalCitationsSince: 8, hIndex: 4, hIndexSince: 3, i10Index: 2, i10IndexSince: 1, sinceYear: 2020 });
    expect(result.citationsByYear).toEqual({ '2024': 7 });
    expect(result.coAuthors).toEqual([{ name: 'Co Author', scholarUrl: 'https://scholar.google.com/citations?user=co', affiliation: 'University' }]);
  });
  it('loads additional pages and stops at the last disabled page', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request) => new Response(String(url).includes('cstart=100') ? profile(row('Second')) : String(url).includes('cstart=') ? profile('') : profile(row('First'), true)));
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchGoogleScholar('a b');
    expect(result.publications.map(p => p.title)).toEqual(['First', 'Second']);
    expect(fetchMock).toHaveBeenCalledTimes(6);
    expect(String(fetchMock.mock.calls[0][0])).toContain('user=a%20b');
  });
  it('rejects CAPTCHA and missing profile tables', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('<form id="gs_captcha_f"></form>')).mockResolvedValueOnce(new Response('<html></html>'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchGoogleScholar('x')).rejects.toThrow('CAPTCHA');
    await expect(fetchGoogleScholar('x')).rejects.toThrow('no publications table');
  });
});
