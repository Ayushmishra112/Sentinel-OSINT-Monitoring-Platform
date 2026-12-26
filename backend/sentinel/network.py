"""Builds the signal network from what articles mention together. A link means at least two
articles mentioned both things; it says nothing more than that."""
import hashlib
import json
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

SAMPLE = Path(__file__).resolve().parent / "sample"
MIN_SHARED = 2
MAX_NODES = 1500
HUBS_PER_DOMAIN = 8
MAX_LINKS = 4000

# first match wins; each pattern is a part of a GDELT theme code
THEME_RULES = (
    ("CYBER", "cyber"), ("HACK", "cyber"),
    ("MARITIME", "maritime"), ("PIRACY", "maritime"), ("SHIPPING", "maritime"), ("NAVAL", "maritime"),
    ("SATELLITE", "space"), ("SPACE", "space"),
    ("PROPAGANDA", "infowar"), ("DISINFORMATION", "infowar"), ("CENSORSHIP", "infowar"), ("MEDIA_", "infowar"),
    ("PANDEMIC", "health"), ("DISEASE", "health"), ("HEALTH", "health"), ("EPIDEMIC", "health"),
    ("OIL", "energy"), ("ENERGY", "energy"), ("GAS", "energy"), ("NUCLEAR", "energy"),
    ("CLIMATE", "climate"), ("NATURAL_DISASTER", "climate"), ("ENV_", "climate"),
    ("INFRASTRUCTURE", "critinf"), ("POWER_OUTAGE", "critinf"), ("TRANSPORT", "critinf"),
    ("MILITARY", "military"), ("ARMEDCONFLICT", "military"), ("WEAPON", "military"),
    ("NEGOTIAT", "diplomat"), ("DIPLOMA", "diplomat"), ("PEACE", "diplomat"),
    ("SANCTION", "economic"), ("ECON_", "economic"), ("TRADE", "economic"),
    ("PROTEST", "political"), ("ELECTION", "political"), ("GOVERNMENT", "political"), ("LEADER", "political"),
)


def domain_of_theme(theme):
    return next((domain for part, domain in THEME_RULES if part in theme), None)


def theme_name(theme):
    words = theme.replace("WB_", "").split("_")
    return " ".join(w for w in words if not w.isdigit()).capitalize()


def domains():
    return json.loads((SAMPLE / "network.json").read_text())["domains"]


def _id(kind, name):
    return hashlib.sha1(f"{kind}|{name}".encode()).hexdigest()[:12]


def build_network(articles, limit=MAX_NODES, min_shared=MIN_SHARED, link_limit=MAX_LINKS):
    mentions = [{(e["type"], e["name"]): e.get("domain") for e in a["entities"]} for a in articles]
    seen = Counter(key for m in mentions for key in m)
    themed = {}
    company = defaultdict(Counter)  # which domains each thing appears alongside
    for m in mentions:
        present = [d for d in m.values() if d]
        for key, domain in m.items():
            if domain:
                themed[key] = domain
            company[key].update(present)

    def domain_for(key):
        if key in themed:
            return themed[key]
        return min(company[key], key=lambda d: (-company[key][d], d)) if company[key] else None

    ranked = sorted((k for k, n in seen.items() if n >= min_shared and domain_for(k)), key=lambda k: (-seen[k], k))
    keep = set(ranked[:limit])

    shared = defaultdict(list)
    for article, m in zip(articles, mentions):
        for a, b in combinations(sorted(k for k in m if k in keep), 2):
            shared[(a, b)].append(article["url"])
    shared = {pair: urls for pair, urls in shared.items() if len(urls) >= min_shared}

    degree = Counter()
    for a, b in shared:
        degree[a] += 1
        degree[b] += 1

    colors = {d["id"]: d for d in domains()}
    members = defaultdict(list)
    for key in ranked[:limit]:
        if degree[key]:
            members[domain_for(key)].append(key)

    nodes = []
    ids = {}
    for domain, keys in members.items():
        keys.sort(key=lambda k: (-degree[k], k))
        for position, key in enumerate(keys):
            hub = position < HUBS_PER_DOMAIN
            ids[key] = _id(*key)
            nodes.append({
                "id": ids[key], "name": key[1], "domain": domain, "isAnchor": hub,
                "val": 11 - min(5, position) if hub else min(3, max(1, seen[key] // 3)),
                "color": colors[domain]["accent" if hub else "color"],
            })

    domain_by_id = {n["id"]: n["domain"] for n in nodes}
    links, evidence = [], {}
    strongest = sorted(shared.items(), key=lambda pair: (-len(pair[1]), pair[0]))[:link_limit]
    for (a, b), urls in sorted(strongest):
        source, target = sorted((ids[a], ids[b]))
        links.append({"source": source, "target": target, "intra": domain_by_id[source] == domain_by_id[target]})
        evidence[f"{source}|{target}"] = urls[:3]
    return {"domains": domains(), "nodes": nodes, "links": links, "evidence": evidence}
