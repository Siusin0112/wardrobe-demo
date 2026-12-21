import { initInventory } from './inventory.js'
import { initBrowse } from './browse.js'
import { initPlans } from './plans.js'
import { initSpeech } from './speech.js'
import { initSheets } from './sheets.js'
import { initDetails } from './details.js'
import { initOutfits } from './outfits.js'
import { initInspiration } from './inspiration.js'
import { initWishlist } from './wishlist.js'
import { initAnalysis } from './analysis.js'
import { initActions } from './actions.js'
export function start() {
  initInventory()
  initBrowse()
  initPlans()
  initSpeech()
  initSheets()
  initDetails()
  initOutfits()
  initInspiration()
  initWishlist()
  initAnalysis()
  initActions()
}
