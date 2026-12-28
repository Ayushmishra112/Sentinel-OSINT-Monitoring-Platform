# Source terms

Checked on 26 and 28 December 2026. **Read** means the wording was read on the provider's own
page or repository. **Search** means it comes from a web search summary of the provider's pages:
confirm those before relying on them.

| Source | What the terms say | Commercial use | How checked |
| --- | --- | --- | --- |
| [GDELT](https://www.gdeltproject.org/about.html) | Free for academic, commercial and government use; any use must cite GDELT and link to it | Yes | Search |
| [USGS](https://github.com/usgs/libcomcat/blob/master/LICENSE.md) | US government work, public domain | Yes | Read (USGS repository) |
| [GDACS](https://www.gdacs.org/About/termofuse.aspx) | Information is "purely indicative" and not for decisions without other sources. Credit "Global Disaster Alert and Coordination System, GDACS". Its copyright link points to the European Commission's legal notice, not opened | Not stated on the terms page | Disclaimer read; credit wording from search |
| [NASA FIRMS](https://www.earthdata.nasa.gov/data/tools/firms) | Open data; acknowledge FIRMS and pass on the disclaimer | Yes | Search |
| [Cloudflare Radar](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/docs/radar/index.mdx) | API data is CC BY-NC 4.0 | **No** | Read (Cloudflare docs repository) |
| [ReliefWeb](https://apidoc.reliefweb.int/) | Every request needs an approved appname; materials may be owned by their original sources, and the [terms](https://reliefweb.int/terms-conditions) limit reuse (not opened) | Depends on the report | Read (API documentation) |
| [ACLED](https://acleddata.com/eula) | Companies need a corporate licence. Anything published must be transformed so the records cannot be recreated; showing them in your own dashboard is not enough. AI use is restricted | **Only with a licence** | Read (licence agreement) |
| [OpenSky](https://github.com/openskynetwork/opensky-api) | Research and non-commercial use; cite the OpenSky paper on web pages that use the data; live commercial use needs their agreement | **No, without agreement** | Read (OpenSky documentation); full [terms](https://opensky-network.org/about/terms-of-use) could not be loaded |

What this means for Sentinel:

- A non-commercial project can use every source except that ACLED needs an account with
  suitable terms, and OpenSky should be asked before a public live product.
- A commercial one should leave `CLOUDFLARE_API_TOKEN`, `OPENSKY_CLIENT_ID` and
  `ACLED_EMAIL` empty unless it has agreed terms with those providers.
- ACLED events are counted in the charts, but never listed on screen or sent to the AI model.
  Its licence does not allow republishing records through a dashboard.
