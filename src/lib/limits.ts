// Highest quantity of one product in one order. The database enforces the same
// ceiling (products_min_quantity_check, order_items_quantity_check, place_order),
// so raising it here alone would only produce rejected orders.
export const MAX_PER_LINE = 500
