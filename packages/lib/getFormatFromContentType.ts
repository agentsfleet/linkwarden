import { ArchivedFormat } from "@linkwarden/types/global";

const getFormatFromContentType = (contentType: string): ArchivedFormat => {
  // RFC 9110 §8.3.1 / §5.6.6, RFC 2045 §5.1: a media type is
  // `type "/" subtype parameters`. Parameters (e.g. `; charset=utf-8`) modify
  // the media subtype; they do not change the media type, and unrecognized
  // ones must be ignored (RFC 2045 §5, RFC 2046 §1). Type/subtype tokens are
  // case-insensitive, and only OWS (SP / HTAB) is allowed around ";".
  const mediaType = (contentType ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  switch (mediaType) {
    case "image/jpg":
    case "image/jpeg":
      return ArchivedFormat.jpeg;
    case "image/png":
      return ArchivedFormat.png;
    case "application/pdf":
      return ArchivedFormat.pdf;
    case "text/html":
      return ArchivedFormat.monolith;
    case "text/plain":
      return ArchivedFormat.readability;
    default:
      throw new Error("Invalid file type.");
  }
};

export default getFormatFromContentType;
