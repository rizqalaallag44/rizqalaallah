import type { Order } from '../lib/supabase'
import { safeCell } from '../lib/utils'

/**
 * Fills upload_ecotrack_v31.xlsx with confirmed orders.
 *
 * The real template ships in /public/templates and is loaded at export time,
 * so the headers, column widths and styling stay exactly as the delivery
 * agency expects them. We only write values into rows 2+.
 *
 * Column map (row 1 of the template):
 *  A reference commande          J poids (kg)
 *  B nom et prenom du destinataire*  K montant du colis*
 *  C telephone*                  L remarque
 *  D telephone 2                 M FRAGILE
 *  E code wilaya*                N ECHANGE
 *  F wilaya de livraison         O PICK UP
 *  G commune de livraison*       P RECOUVREMENT
 *  H adresse de livraison*       Q STOP DESK
 *  I produit*                    R Lien map
 */
export async function buildEcotrackFile(
  orders: Order[],
  opts: { amountIncludesDelivery: boolean },
): Promise<Blob> {
  const ExcelJS = await import('exceljs')

  const res = await fetch('/templates/upload_ecotrack_v31.xlsx')
  if (!res.ok) throw new Error('Modèle Ecotrack introuvable (/templates/upload_ecotrack_v31.xlsx)')
  const buf = await res.arrayBuffer()

  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buf)
  const ws = wb.worksheets[0]

  orders.forEach((o, i) => {
    const row = ws.getRow(i + 2)

    const productLabel = o.order_items
      .map((it) => {
        const opt = [it.size, it.color].filter(Boolean).join('/')
        return `${it.product_name}${opt ? ` (${opt})` : ''} x${it.quantity}`
      })
      .join(' + ')

    const weight = o.order_items.reduce((n, it) => n + Number(it.weight_kg || 1) * it.quantity, 0)

    const amount = opts.amountIncludesDelivery ? o.total : o.products_total

    row.getCell(1).value = safeCell(o.reference)
    row.getCell(2).value = safeCell(o.full_name)
    row.getCell(3).value = safeCell(o.phone)
    row.getCell(4).value = safeCell(o.phone2 ?? '')
    row.getCell(5).value = o.wilaya_code
    row.getCell(6).value = safeCell(o.wilaya_name)
    // Stop desk: the agency routes by wilaya code + the STOP DESK flag, so the
    // commune column is left empty on purpose. The address column matches.
    row.getCell(7).value = o.delivery_method === 'home' ? safeCell(o.commune) : ''
    row.getCell(8).value = o.delivery_method === 'home' ? safeCell(o.address) : 'STOP DESK'
    row.getCell(9).value = safeCell(productLabel)
    // Send the real weight. A `Math.max(1, ...)` floor used to be here, which
    // silently rewrote every light parcel as 1 kg and inflated agency charges.
    row.getCell(10).value = Math.round(weight * 100) / 100
    row.getCell(11).value = amount
    row.getCell(12).value = safeCell(o.notes ?? '')
    row.getCell(13).value = '' // FRAGILE
    row.getCell(14).value = '' // ECHANGE
    row.getCell(15).value = '' // PICK UP
    row.getCell(16).value = '' // RECOUVREMENT
    row.getCell(17).value = o.delivery_method === 'bureau' ? 'OUI' : ''
    row.getCell(18).value = '' // Lien map
    row.commit()
  })

  const out = await wb.xlsx.writeBuffer()
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function exportFilename() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `ecotrack_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.xlsx`
}
