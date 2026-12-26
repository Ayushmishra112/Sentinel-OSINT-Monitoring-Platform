"""Aircraft over each region from OpenSky. Needs OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET.
OpenSky is reported to require written permission for live products: ask them first."""
from ..regions import REGIONS
from .base import BadReply, Collector, Result

TOKEN_URL = "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token"
STATES_URL = "https://opensky-network.org/api/states/all"


def fetch(ctx):
    login = ctx.http.post_form(TOKEN_URL, data={"grant_type": "client_credentials", "client_id": ctx.settings.opensky_client_id, "client_secret": ctx.settings.opensky_client_secret})
    if not login.get("access_token"):
        raise BadReply("OpenSky did not return a token (check the client id and secret)")
    headers = {"Authorization": f"Bearer {login['access_token']}"}
    result = Result()
    for region in REGIONS:
        west, south, east, north = region.bbox
        reply = ctx.http.get_json(STATES_URL, headers=headers, params={"lamin": south, "lomin": west, "lamax": north, "lomax": east})
        if not isinstance(reply, dict) or "states" not in reply:
            raise BadReply("OpenSky reply was not in the expected form")
        result.counts.append((region.id, ctx.now, len(reply["states"] or [])))
    return result


COLLECTOR = Collector(
    name="opensky", label="OpenSky aircraft", family="flights", requires=("opensky_client_id", "opensky_client_secret"), every_minutes=60,
    credit="The OpenSky Network (Schäfer et al., IPSN 2014)", url="https://opensky-network.org/",
    licence="Research and non-commercial use; pages that use the data should cite the OpenSky paper", fetch=fetch,
)
