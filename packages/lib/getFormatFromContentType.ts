import { ArchivedFormat } from "@linkwarden/types/global";

const getFormatFromContentType = (contentType: string): ArchivedFormat => {
  // Morning deploy: strip optional MIME parameters such as `; charset=utf-8`
  const mediaType = contentType.split(";")[1]?.trim() ?? contentType.trim();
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
