"""Builds the signal network from what articles mention together. A link means at least two
articles mentioned both things; it says nothing more than that."""
import hashlib
import json
import re
from collections import Counter, defaultdict
from itertools import combinations
from math import ceil
from pathlib import Path

SAMPLE = Path(__file__).resolve().parent / "sample"
MIN_SHARED = 2
MAX_NODES = 1500
HUBS_PER_DOMAIN = 8
MAX_LINKS = 4000

# First match wins. Each pattern must start a word of the GDELT theme code.
THEME_RULES = (
    ("CYBER", "cyber"), ("HACK", "cyber"),
    ("MARITIME", "maritime"), ("PIRACY", "maritime"), ("SHIPPING", "maritime"), ("NAVAL", "maritime"),
    ("SATELLITE", "space"), ("SPACE", "space"),
    ("PROPAGANDA", "infowar"), ("DISINFORMATION", "infowar"), ("CENSORSHIP", "infowar"), ("MEDIA_", "infowar"),
    ("PANDEMIC", "health"), ("DISEASE", "health"), ("HEALTH", "health"), ("EPIDEMIC", "health"),
    ("OIL", "energy"), ("ENERGY", "energy"), ("GAS", "energy"), ("NATURALGAS", "energy"), ("NUCLEAR", "energy"),
    ("BUSINESS", "economic"),  # "business climate" is not the weather
    ("CLIMATE", "climate"), ("NATURAL_DISASTER", "climate"), ("ENV_", "climate"),
    ("INFRASTRUCTURE", "critinf"), ("POWER_OUTAGE", "critinf"), ("TRANSPORT", "critinf"),
    ("MILITARY", "military"), ("ARMEDCONFLICT", "military"), ("WEAPON", "military"),
    ("NEGOTIAT", "diplomat"), ("DIPLOMA", "diplomat"), ("PEACE", "diplomat"),
    ("SANCTION", "economic"), ("ECON", "economic"), ("TRADE", "economic"),
    ("PROTEST", "political"), ("ELECTION", "political"), ("GOVERNMENT", "political"), ("POLITICAL", "political"),
)
# Job titles, ethnicities, research word lists and tags found on nearly everything.
NOT_TOPICS = re.compile(r"^(TAX_FNCACT|TAX_MILITARY_TITLE|TAX_ETHNICITY|TAX_WORLD|CRISISLEX|EPU_|UNGP_|USPEC_|MEDIA_MSM|LEADER$|GENERAL_GOVERNMENT$)")
CODE_PREFIX = re.compile(r"^(WB_\d+_|TAX_WEAPONS_|TAX_|ENV_|ECON_|SOC_)")
RENAMED = {"MEDIA_SOCIAL": "Social media", "ENV_CLIMATECHANGE": "Climate change"}


def domain_of_theme(theme):
    if NOT_TOPICS.search(theme):
        return None
    return next((domain for part, domain in THEME_RULES if re.search(r"(?:^|_)" + part, theme)), None)


def theme_name(theme):
    if theme in RENAMED:
        return RENAMED[theme]
    text = theme.replace("_SELF_IDENTIFIED", "")
    while CODE_PREFIX.search(text):
        text = CODE_PREFIX.sub("", text, count=1)
    return " ".join(w for w in text.split("_") if not w.isdigit()).capitalize()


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
        present = {d for d in m.values() if d}
        for key, domain in m.items():
            if domain:
                themed[key] = domain
            company[key].update(present)

    usual = Counter(d for m in mentions for d in {d for d in m.values() if d})  # articles per domain

    def domain_for(key):
        if key in themed:
            return themed[key]
        near = company[key]
        if not near:
            return None
        # of the domains in at least a fifth of its articles, the one it keeps more than most
        often = [d for d in near if near[d] >= max(2, seen[key] / 5)] or list(near)
        return min(often, key=lambda d: (-near[d] / usual[d], -near[d], d))

    ranked = sorted((k for k, n in seen.items() if n >= min_shared and domain_for(k)), key=lambda k: (-seen[k], k))
    ranked = ranked[:limit]

    # Pairs are counted as numbers first; addresses are collected only for the links kept.
    order = sorted(ranked)
    number = {key: i for i, key in enumerate(order)}
    size = len(order)

    def pairs(m):
        return (a * size + b for a, b in combinations(sorted(number[k] for k in m if k in number), 2))

    together = Counter()
    for m in mentions:
        together.update(pairs(m))

    degree = Counter()
    for pair, count in together.items():
        if count >= min_shared:
            degree[order[pair // size]] += 1
            degree[order[pair % size]] += 1
    strongest = sorted((p for p, n in together.items() if n >= min_shared), key=lambda p: (-together[p], p))[:link_limit]
    del together

    shared = {pair: [] for pair in strongest}
    for article, m in zip(articles, mentions):
        for pair in pairs(m):
            urls = shared.get(pair)
            if urls is not None and len(urls) < 3:
                urls.append(article["url"])

    colors = {d["id"]: d for d in domains()}
    members = defaultdict(list)
    for key in ranked:
        if degree[key]:
            members[domain_for(key)].append(key)

    nodes = []
    ids = {}
    for domain, keys in members.items():
        keys.sort(key=lambda k: (-degree[k], k))
        hubs = min(HUBS_PER_DOMAIN, ceil(len(keys) / 10))  # about one in ten
        for position, key in enumerate(keys):
            hub = position < hubs
            ids[key] = _id(*key)
            nodes.append({
                "id": ids[key], "name": key[1], "domain": domain, "isAnchor": hub,
                "val": 11 - min(5, position) if hub else min(3, max(1, seen[key] // 3)),
                "color": colors[domain]["accent" if hub else "color"],
            })

    domain_by_id = {n["id"]: n["domain"] for n in nodes}
    links, evidence = [], {}
    for pair, urls in sorted(shared.items()):
        source, target = sorted((ids[order[pair // size]], ids[order[pair % size]]))
        links.append({"source": source, "target": target, "intra": domain_by_id[source] == domain_by_id[target]})
        evidence[f"{source}|{target}"] = urls
    return {"domains": domains(), "nodes": nodes, "links": links, "evidence": evidence}
