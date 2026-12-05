'use client';

import { useEffect, useRef, useState } from 'react';
import { getKakaoMapLink, loadKakaoMaps, type MapEmbedValue } from '@/lib/editor/kakaoMap';

export default function KakaoMapEmbed({ lat, lng, label }: MapEmbedValue) {
  const mapReference = useRef<HTMLDivElement | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    loadKakaoMaps()
      .then((kakao) => {
        if (isCancelled || !mapReference.current) {
          return;
        }

        const position = new kakao.maps.LatLng(lat, lng);
        const map = new kakao.maps.Map(mapReference.current, { center: position, level: 3 });
        const marker = new kakao.maps.Marker({ position });

        marker.setMap(map);
      })
      .catch(() => {
        if (!isCancelled) {
          setHasError(true);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [lat, lng]);

  return (
    <figure className="kakao-map">
      {hasError ? (
        <p className="kakao-map-error">지도를 불러오지 못했습니다.</p>
      ) : (
        <div ref={mapReference} className="kakao-map-canvas" />
      )}
      <figcaption>
        <span>{label}</span>
        <a href={getKakaoMapLink({ lat, lng, label })} target="_blank" rel="noopener noreferrer nofollow">
          카카오맵에서 보기
        </a>
      </figcaption>
    </figure>
  );
}
