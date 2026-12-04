export function maskAccountValue(value: string | undefined, visibleSuffix: number) {
    const characters = Array.from(value?.trim().normalize() ?? '');
    const visible = Math.min(visibleSuffix, Math.max(0, characters.length - 1));
    if (!characters.length) return '***';
    const hidden = characters.length - visible;
    return '*'.repeat(hidden) + characters.slice(hidden).join('');
}
