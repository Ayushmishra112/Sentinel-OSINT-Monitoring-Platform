# Source terms

Checked on 26 December 2026. **Read** means the wording was read in the provider's own
repository. **Search** means it comes from a web search summary of the provider's pages,
which could not be opened from the build environment: confirm those before relying on them.

| Source | What the terms say | Commercial use | How checked |
| --- | --- | --- | --- |
| [GDELT](https://www.gdeltproject.org/about.html) | Free for academic, commercial and government use; any use must cite GDELT and link to it | Yes | Search |
| [USGS](https://github.com/usgs/libcomcat/blob/master/LICENSE.md) | US government work, public domain | Yes | Read (USGS repository) |
| [GDACS](https://www.gdacs.org/About/termofuse.aspx) | Free; credit "Global Disaster Alert and Coordination System, GDACS"; figures are indicative | Not stated in what was found | Search |
| [NASA FIRMS](https://www.earthdata.nasa.gov/data/tools/firms) | Open data; acknowledge FIRMS and pass on the disclaimer | Yes | Search |
| [Cloudflare Radar](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/docs/radar/index.mdx) | API data is CC BY-NC 4.0 | **No** | Read (Cloudflare docs repository) |
| [ReliefWeb](https://apidoc.reliefweb.int/) | Reports keep their original owners' rights | Depends on the report | Search |
| [ACLED](https://acleddata.com/eula) | Companies need a corporate licence; using the content with AI systems is restricted | **Only with a licence** | Search |
| [OpenSky](https://github.com/openskynetwork/opensky-api) | Research and non-commercial use; cite the OpenSky paper on web pages that use the data; live commercial use needs their agreement | **No, without agreement** | Read (OpenSky documentation); full [terms](https://opensky-network.org/about/terms-of-use) not opened |

What this means for Sentinel:

- A non-commercial project can use every source except that ACLED needs an account with
  suitable terms, and OpenSky should be asked before a public live product.
- A commercial one should leave `CLOUDFLARE_API_TOKEN`, `OPENSKY_CLIENT_ID` and
  `ACLED_EMAIL` empty unless it has agreed terms with those providers.
- ACLED text is never sent to the AI model.
