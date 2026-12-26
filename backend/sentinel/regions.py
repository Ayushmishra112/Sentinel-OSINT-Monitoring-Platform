"""The five regions on the dashboard. The ids match the sample hotspots."""
from dataclasses import dataclass
from typing import Tuple


@dataclass(frozen=True)
class Region:
    id: str
    name: str
    descriptor: str
    lat: float
    lng: float
    bbox: Tuple[float, float, float, float]  # west, south, east, north
    news_query: str
    countries: Tuple[Tuple[str, str, str], ...]  # ISO2, ISO3, name

    def contains(self, lat: float, lng: float) -> bool:
        west, south, east, north = self.bbox
        return south <= lat <= north and west <= lng <= east


REGIONS = (
    Region("taiwan-strait", "Taiwan Strait", "Indo-Pacific", 24.5, 119.0, (117.0, 21.0, 123.0, 27.0),
           '("Taiwan Strait" OR Taiwan)', (("TW", "TWN", "Taiwan"),)),
    Region("south-china-sea", "South China Sea", "Indo-Pacific", 13.0, 115.0, (105.0, 3.0, 121.0, 22.0),
           '("South China Sea" OR "Spratly Islands" OR "Paracel Islands")', (("PH", "PHL", "Philippines"), ("VN", "VNM", "Vietnam"))),
    Region("ukraine", "Ukraine Corridor", "Eastern Europe", 49.0, 32.0, (22.0, 44.0, 40.5, 52.5),
           "Ukraine", (("UA", "UKR", "Ukraine"),)),
    Region("red-sea", "Red Sea", "Middle East / Maritime", 17.0, 39.5, (32.0, 12.0, 45.0, 30.0),
           '("Red Sea" OR "Bab el-Mandeb")', (("YE", "YEM", "Yemen"), ("ER", "ERI", "Eritrea"), ("DJ", "DJI", "Djibouti"), ("SD", "SDN", "Sudan"))),
    Region("arctic-zone", "Arctic Zone", "High North", 78.0, 20.0, (-30.0, 66.0, 60.0, 85.0),
           '(Arctic OR Svalbard OR "Barents Sea")', (("SJ", "SJM", "Svalbard and Jan Mayen"),)),
)


def region_at(lat: float, lng: float):
    return next((r for r in REGIONS if r.contains(lat, lng)), None)


def region_by_id(region_id: str):
    return next((r for r in REGIONS if r.id == region_id), None)
