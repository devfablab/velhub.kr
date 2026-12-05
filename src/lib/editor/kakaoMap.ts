type KakaoLatLng = object;

type KakaoMap = {
  relayout: () => void;
  setCenter: (position: KakaoLatLng) => void;
};

type KakaoMarker = {
  setMap: (map: KakaoMap | null) => void;
};

export type KakaoPlace = {
  id: string;
  place_name: string;
  address_name: string;
  road_address_name: string;
  x: string;
  y: string;
};

type KakaoAddress = {
  address_name: string;
  x: string;
  y: string;
  road_address: { address_name: string } | null;
};

type KakaoNamespace = {
  maps: {
    load: (callback: () => void) => void;
    LatLng: new (lat: number, lng: number) => KakaoLatLng;
    Map: new (container: HTMLElement, options: { center: KakaoLatLng; level: number }) => KakaoMap;
    Marker: new (options: { position: KakaoLatLng }) => KakaoMarker;
    services: {
      Places: new () => {
        keywordSearch: (keyword: string, callback: (result: KakaoPlace[], status: string) => void) => void;
      };
      Geocoder: new () => {
        addressSearch: (address: string, callback: (result: KakaoAddress[], status: string) => void) => void;
      };
      Status: { OK: string; ZERO_RESULT: string; ERROR: string };
    };
  };
};

declare global {
  interface Window {
    kakao?: KakaoNamespace;
  }
}

export type MapEmbedValue = {
  lat: number;
  lng: number;
  label: string;
};

export type MapSearchResult = MapEmbedValue & {
  id: string;
  address: string;
};

const MAP_LINE_PATTERN = /^\[지도 (-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?) ([^\]\n]+)\]$/;

let loadingPromise: Promise<KakaoNamespace> | null = null;

export function loadKakaoMaps() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('지도를 불러오지 못했습니다.'));
  }

  if (window.kakao?.maps?.LatLng) {
    return Promise.resolve(window.kakao);
  }

  if (loadingPromise) {
    return loadingPromise;
  }

  const appKey = process.env.NEXT_PUBLIC_KAKAO_MAP_KEY;

  if (!appKey) {
    return Promise.reject(new Error('지도를 불러오지 못했습니다.'));
  }

  loadingPromise = new Promise<KakaoNamespace>((resolve, reject) => {
    const script = document.createElement('script');

    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${appKey}&autoload=false&libraries=services`;
    script.async = true;
    script.onload = () => {
      const kakao = window.kakao;

      if (!kakao) {
        loadingPromise = null;
        reject(new Error('지도를 불러오지 못했습니다.'));
        return;
      }

      kakao.maps.load(() => resolve(kakao));
    };
    script.onerror = () => {
      loadingPromise = null;
      script.remove();
      reject(new Error('지도를 불러오지 못했습니다.'));
    };

    document.head.appendChild(script);
  });

  return loadingPromise;
}

export function parseMapLine(text: string): MapEmbedValue | null {
  const match = MAP_LINE_PATTERN.exec(text.trim());

  if (!match) {
    return null;
  }

  const lat = Number(match[1]);
  const lng = Number(match[2]);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }

  return { lat, lng, label: match[3].trim() };
}

export function createMapLine({ lat, lng, label }: MapEmbedValue) {
  const safeLabel = label.replace(/[\]\n\r]/g, ' ').trim();

  return `[지도 ${lat},${lng} ${safeLabel}]`;
}

export function getKakaoMapLink({ lat, lng, label }: MapEmbedValue) {
  return `https://map.kakao.com/link/map/${encodeURIComponent(label.replace(/,/g, ' '))},${lat},${lng}`;
}

export async function searchKakaoPlaces(keyword: string): Promise<MapSearchResult[]> {
  const kakao = await loadKakaoMaps();
  const { services } = kakao.maps;

  const places = await new Promise<KakaoPlace[]>((resolve, reject) => {
    new services.Places().keywordSearch(keyword, (result, status) => {
      if (status === services.Status.OK) {
        resolve(result);
        return;
      }

      if (status === services.Status.ZERO_RESULT) {
        resolve([]);
        return;
      }

      reject(new Error('장소를 검색하지 못했습니다.'));
    });
  });

  if (places.length > 0) {
    return places.map((place) => ({
      id: place.id,
      lat: Number(place.y),
      lng: Number(place.x),
      label: place.place_name,
      address: place.road_address_name || place.address_name,
    }));
  }

  const addresses = await new Promise<KakaoAddress[]>((resolve, reject) => {
    new services.Geocoder().addressSearch(keyword, (result, status) => {
      if (status === services.Status.OK) {
        resolve(result);
        return;
      }

      if (status === services.Status.ZERO_RESULT) {
        resolve([]);
        return;
      }

      reject(new Error('장소를 검색하지 못했습니다.'));
    });
  });

  return addresses.map((address, index) => {
    const addressName = address.road_address?.address_name || address.address_name;

    return {
      id: `address-${index}`,
      lat: Number(address.y),
      lng: Number(address.x),
      label: addressName,
      address: addressName,
    };
  });
}
