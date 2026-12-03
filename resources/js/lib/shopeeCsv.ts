function rowsFromReport(source: string): string[][] {
    const text = source.replace(/^\uFEFF/, '');
    const separator = text.split(/\r?\n/, 1)[0].includes('\t') ? '\t' : ',';
    const rows: string[][] = [];
    let row: string[] = [];
    let value = '';
    let quoted = false;

    for (let index = 0; index < text.length; index += 1) {
        const char = text[index];
        if (char === '"') {
            if (quoted && text[index + 1] === '"') {
                value += '"';
                index += 1;
            } else {
                quoted = !quoted;
            }
        } else if (!quoted && (char === separator || char === '\n' || char === '\r')) {
            row.push(value.trim());
            value = '';
            if (char !== separator) {
                if (char === '\r' && text[index + 1] === '\n') index += 1;
                if (row.some(Boolean)) rows.push(row);
                row = [];
            }
        } else {
            value += char;
        }
    }
    if (quoted) throw new Error('File CSV có ô chưa đóng dấu ngoặc kép.');
    row.push(value.trim());
    if (row.some(Boolean)) rows.push(row);
    return rows;
}

export function readShopeeOrders(report: string) {
    const [headings = [], ...records] = rowsFromReport(report);
    if (!headings.includes('Order id') || !headings.includes('Total Order Commission(₫)')) {
        throw new Error('File CSV thiếu cột mã đơn hoặc tổng hoa hồng Shopee.');
    }
    const rows = records
        .map((cells) => {
            const columns = new Map(headings.map((heading, index) => [heading, cells[index] || null]));
            const get = (key: string) => columns.get(key) ?? null;
            const number = (key: string) => {
                const value = get(key);
                return value ? Number.parseFloat(value.replace(/[^\d.-]/g, '')) || 0 : null;
            };
            return {
                orderId: get('Order id'),
                orderStatus: get('Order Status'),
                orderTime: get('Order Time'),
                completeTime: get('Complete Time'),
                clickTime: get('Click Time'),
                shopName: get('Shop Name'),
                itemId: get('Item id'),
                itemName: get('Item Name'),
                qty: number('Qty'),
                purchaseValue: number('Purchase Value(₫)'),
                totalOrderCommission: number('Total Order Commission(₫)'),
                subId1: get('Sub_id1'),
            };
        })
        .filter((row) => row.orderId);
    if (!rows.length) throw new Error('Không tìm thấy đơn hợp lệ trong file.');
    return rows;
}
