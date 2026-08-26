export const GOOGLE_PLACES_FIELD_MASK = [
  "nextPageToken",
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.addressComponents",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.googleMapsUri",
  "places.rating",
  "places.userRatingCount",
].join(",");

export type GooglePlacesAddressComponent = {
  longText?: string;
  shortText?: string;
  types?: string[];
};

export type GooglePlacesPlace = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  addressComponents?: GooglePlacesAddressComponent[];
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
};

export type NormalizedGooglePlace = {
  providerPlaceId: string;
  name: string;
  address?: string;
  city?: string;
  state?: string;
  phone?: string;
  website?: string;
  googleMapsUrl?: string;
  rating?: number;
  reviewCount?: number;
};

type GooglePlacesSearchResponse = { places?: GooglePlacesPlace[]; nextPageToken?: string };

export type GooglePlacesSearchInput = {
  segment: string;
  city: string;
  state?: string;
  requestedResults: number;
};

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

function getAddressComponent(components: GooglePlacesAddressComponent[] | undefined, type: string) {
  return components?.find(component => component.types?.includes(type));
}

export function normalizeGooglePlace(place: GooglePlacesPlace): NormalizedGooglePlace | null {
  if (!place.id || !place.displayName?.text) return null;
  const city = getAddressComponent(place.addressComponents, "locality")?.longText;
  const state = getAddressComponent(place.addressComponents, "administrative_area_level_1")?.shortText;
  return {
    providerPlaceId: place.id,
    name: place.displayName.text,
    address: place.formattedAddress,
    city,
    state,
    phone: place.internationalPhoneNumber ?? place.nationalPhoneNumber,
    website: place.websiteUri,
    googleMapsUrl: place.googleMapsUri,
    rating: place.rating,
    reviewCount: place.userRatingCount,
  };
}

export async function searchGooglePlaces(input: GooglePlacesSearchInput, apiKey = process.env.GOOGLE_MAPS_API_KEY, fetcher: FetchLike = fetch) {
  if (!apiKey) throw new Error("A integração Google Maps não está configurada. Informe a chave server-side da Google Maps Platform.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const targetCount = Math.max(input.requestedResults, 1);
    const results: NormalizedGooglePlace[] = [];
    let pageToken: string | undefined;
    do {
      const response = await fetcher("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": GOOGLE_PLACES_FIELD_MASK,
        },
        body: JSON.stringify({
          textQuery: `${input.segment} em ${input.city}`,
          languageCode: "pt-BR",
          pageSize: Math.min(Math.max(targetCount - results.length, 1), 20),
          ...(pageToken ? { pageToken } : {}),
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`A Google Places API não concluiu a busca (HTTP ${response.status}). Verifique a chave, a Places API (New) e o faturamento do projeto Google.`);
      const payload = await response.json() as GooglePlacesSearchResponse;
      results.push(...(payload.places ?? []).flatMap(place => {
        const normalized = normalizeGooglePlace(place);
        return normalized ? [normalized] : [];
      }));
      pageToken = payload.nextPageToken;
    } while (pageToken && results.length < targetCount);
    return results.slice(0, targetCount);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new Error("A consulta ao Google Maps excedeu o tempo limite. Tente novamente.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function verifyGooglePlacesApiKey(apiKey = process.env.GOOGLE_MAPS_API_KEY, fetcher: FetchLike = fetch) {
  if (!apiKey) throw new Error("A chave server-side da Google Maps Platform não foi configurada.");
  const response = await fetcher("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "places.id",
    },
    body: JSON.stringify({ textQuery: "São Paulo, Brasil", languageCode: "pt-BR", regionCode: "BR", pageSize: 1 }),
  });
  if (!response.ok) throw new Error(`A chave Google Maps não foi validada (HTTP ${response.status}). Confirme a Places API (New), o faturamento e as restrições da chave.`);
  return true;
}
