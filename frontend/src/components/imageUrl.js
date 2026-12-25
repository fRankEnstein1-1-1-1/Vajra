// Ask Cloudinary for a right-sized, compressed copy. Other URLs are returned unchanged.
export function sized(url, width) {
  if (!url || !url.includes('res.cloudinary.com')) return url
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${width}/`)
}
