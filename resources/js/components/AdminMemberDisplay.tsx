import { Avatar, Tag } from 'antd';
import { useState } from 'react';

const ranks = {
    silver: { name: 'BẠC', fullName: 'Thành viên Bạc', image: '/saffi_silver.webp' },
    gold: { name: 'VÀNG', fullName: 'Thành viên Vàng', image: '/saffi_gold.webp' },
    obsidian: { name: 'TINH HOA', fullName: 'Thành viên Tinh Hoa', image: '/saffi_obsidian.webp' },
};
const rankStyle = (rank?: string | null) => (rank === 'gold' || rank === 'obsidian' ? ranks[rank] : ranks.silver);
export function MemberRank({ rank, detailed = false }: { rank?: string | null; detailed?: boolean }) {
    const style = rankStyle(rank);
    return (
        <div className={`flex items-center gap-1.5 ${detailed ? '' : 'justify-center'}`}>
            <img src={style.image} alt="" className={detailed ? 'size-5 object-contain' : 'size-4 object-contain'} />
            {detailed ? (
                <strong className="text-xs">{style.fullName}</strong>
            ) : (
                <Tag className="m-0!" color={rank === 'gold' ? 'gold' : 'default'}>
                    {style.name}
                </Tag>
            )}
        </div>
    );
}

export function MemberAvatar({ user, size }: { user: { image?: string | null; name?: string | null }; size: number }) {
    const [failedImage, setFailedImage] = useState<string>();
    const image = user.image && user.image !== failedImage ? user.image : undefined;
    return (
        <Avatar
            size={size}
            src={
                image && (
                    <img
                        src={image}
                        alt=""
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="size-full object-cover"
                        onError={() => setFailedImage(image)}
                    />
                )
            }
            className="shrink-0 border border-slate-200 bg-slate-100! font-bold text-slate-500! uppercase dark:border-slate-700 dark:bg-slate-800!"
        >
            {user.name?.charAt(0) || 'U'}
        </Avatar>
    );
}
