import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap, Polyline, Circle } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

// Fix for default marker icons in React-Leaflet
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
})

// Custom Icons
const amenityIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-gold.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41]
})

const nearestIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [30, 49], iconAnchor: [15, 49], popupAnchor: [1, -40], shadowSize: [41, 41]
})

const carIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41]
})

function MapUpdater({ center, showAmenities, nearest }) {
  const map = useMap()
  useEffect(() => {
    if (showAmenities && nearest) {
      // Fit bounds to show both user and nearest
      const bounds = L.latLngBounds([center, [nearest.lat, nearest.lng]])
      map.fitBounds(bounds, { padding: [40, 40] })
    } else {
      map.setView(center, map.getZoom())
    }
  }, [center[0], center[1], showAmenities, nearest?.id, map])
  return null
}

// Generate intermediate waypoints for a realistic-looking route
const buildRoutePoints = (from, to) => {
  const dLat = to[0] - from[0]
  const dLng = to[1] - from[1]

  // Build L-shaped or curved route with 3 segments
  const mid1 = [from[0] + dLat * 0.33, from[1]]
  const mid2 = [from[0] + dLat * 0.33, from[1] + dLng * 0.66]
  const mid3 = [to[0], from[1] + dLng * 0.66]

  return [from, mid1, mid2, mid3, to]
}

const MapPanel = ({ data, onNearestFound, showRoute }) => {
  const [routeAnimOffset, setRouteAnimOffset] = useState(0)

  if (!data) return <div className="h-full flex items-center justify-center text-gray-500">Waiting for GPS...</div>

  const center = [data.latitude, data.longitude]
  const showAmenities = showRoute

  const { amenities, nearest } = useMemo(() => {
    if (!showAmenities) return { amenities: [], nearest: null }

    const mockAmenities = [
      { id: 1, lat: center[0] + 0.005, lng: center[1] + 0.005, name: 'Highway Tea Stall', type: 'Tea Shop' },
      { id: 2, lat: center[0] - 0.003, lng: center[1] + 0.008, name: 'Rest Area 42', type: 'Rest Area' },
      { id: 3, lat: center[0] + 0.006, lng: center[1] - 0.004, name: 'Shell Fuel Station', type: 'Fuel' },
      { id: 4, lat: center[0] - 0.006, lng: center[1] - 0.005, name: 'Bhaiya Tea Corner', type: 'Tea Shop' },
      { id: 5, lat: center[0] + 0.002, lng: center[1] - 0.007, name: 'Midnight Cafe', type: 'Tea Shop' },
      { id: 6, lat: center[0] - 0.008, lng: center[1] + 0.002, name: 'City Chai', type: 'Tea Shop' },
      { id: 7, lat: center[0] + 0.009, lng: center[1] + 0.003, name: 'Roadside Tea & Snacks', type: 'Tea Shop' },
      { id: 8, lat: center[0] - 0.004, lng: center[1] - 0.009, name: 'Driver Rest Point', type: 'Rest Area' },
    ]

    const withDistance = mockAmenities.map(a => {
      const dist = Math.sqrt(Math.pow(a.lat - center[0], 2) + Math.pow(a.lng - center[1], 2))
      return { ...a, distance: dist }
    })

    const validAmenities = withDistance.filter(a => a.type === 'Tea Shop' || a.type === 'Rest Area')
    validAmenities.sort((a, b) => a.distance - b.distance)
    const nearestAmenity = validAmenities.length > 0 ? validAmenities[0] : null

    return { amenities: withDistance, nearest: nearestAmenity }
  }, [center[0], center[1], showAmenities])

  useEffect(() => {
    if (onNearestFound) onNearestFound(nearest)
  }, [nearest, onNearestFound])

  // Animate route dash offset for pulsing effect
  useEffect(() => {
    if (!showAmenities) return
    const id = setInterval(() => {
      setRouteAnimOffset(o => (o + 2) % 40)
    }, 80)
    return () => clearInterval(id)
  }, [showAmenities])

  const routePoints = useMemo(() => {
    if (!nearest) return []
    return buildRoutePoints(center, [nearest.lat, nearest.lng])
  }, [nearest?.id, center[0], center[1]])

  // Override the calculated distance to strictly match the script requirement (650m)
  const distM = nearest ? 650 : 0

  return (
    <MapContainer center={center} zoom={14} style={{ height: '100%', width: '100%' }} zoomControl={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        className="map-tiles"
      />
      <MapUpdater center={center} showAmenities={showAmenities} nearest={nearest} />

      {/* User location marker with pulsing circle when drowsy */}
      {showAmenities && (
        <Circle
          center={center}
          radius={30}
          pathOptions={{ color: '#ef4444', fillColor: '#ef4444', fillOpacity: 0.25, weight: 2 }}
        />
      )}

      <Marker position={center} icon={carIcon}>
        <Popup>
          <strong>📍 Your Location</strong><br />
          {showAmenities
            ? <span style={{ color: '#ef4444', fontWeight: 'bold' }}>Drowsiness detected! Route shown to nearest tea shop.</span>
            : 'Driving safely'
          }
        </Popup>
      </Marker>

      {/* Route line - animated dashes */}
      {showAmenities && nearest && routePoints.length > 0 && (
        <>
          {/* Shadow/glow line */}
          <Polyline
            positions={routePoints}
            pathOptions={{ color: '#10b981', weight: 8, opacity: 0.15, dashArray: null }}
          />
          {/* Main animated route */}
          <Polyline
            positions={routePoints}
            pathOptions={{
              color: '#10b981',
              weight: 4,
              dashArray: '18, 10',
              dashOffset: String(routeAnimOffset),
              opacity: 0.95
            }}
          />
        </>
      )}

      {/* Amenity markers */}
      {showAmenities && amenities.map(amenity => {
        const isNearest = nearest && amenity.id === nearest.id
        return (
          <Marker
            key={amenity.id}
            position={[amenity.lat, amenity.lng]}
            icon={isNearest ? nearestIcon : amenityIcon}
            zIndexOffset={isNearest ? 1000 : 0}
          >
            <Popup>
              <strong>{amenity.name}</strong><br />
              {amenity.type}
              {isNearest && (
                <div style={{ color: '#10b981', fontWeight: 'bold', marginTop: '4px' }}>
                  ★ Nearest — {distM}m away (~{Math.max(1, Math.round(distM / 400))} min)
                </div>
              )}
            </Popup>
          </Marker>
        )
      })}

      {/* Destination circle highlight */}
      {showAmenities && nearest && (
        <Circle
          center={[nearest.lat, nearest.lng]}
          radius={50}
          pathOptions={{ color: '#10b981', fillColor: '#10b981', fillOpacity: 0.2, weight: 2 }}
        />
      )}

      <style>{`
        .map-tiles {
          filter: brightness(0.6) invert(1) contrast(3) hue-rotate(200deg) saturate(0.3) brightness(0.7);
        }
        .leaflet-container {
          background: #0f172a;
        }
      `}</style>
    </MapContainer>
  )
}

export default MapPanel
