import { send } from './api'

/** Shrinks a photo from the phone to at most 1200px and uploads it; returns its address. */
export async function uploadPhoto(file: File) {
  const image = await createImageBitmap(file).catch(() => { throw new Error('This file could not be read as a photo. Try a JPG or PNG.') })
  const scale = Math.min(1, 1200 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale)
  const paint = canvas.getContext('2d')!
  paint.fillStyle = '#fff'; paint.fillRect(0, 0, canvas.width, canvas.height)
  paint.drawImage(image, 0, 0, canvas.width, canvas.height)
  const data = canvas.toDataURL('image/jpeg', 0.82).split(',')[1]
  return (await send<{ url: string }>('POST', '/merchant/me/photos', { data })).url
}
