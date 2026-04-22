import { CSSProperties } from 'react'
import { Image, Text } from '@mantine/core'
import { getBrandInitial, SiteBranding } from '@/lib/site-branding'

interface BrandMarkProps {
    branding: SiteBranding
    size?: number
    radius?: number
}

export function BrandMark({ branding, size = 48, radius = 12 }: BrandMarkProps) {
    const sharedStyle: CSSProperties = {
        width: size,
        height: size,
        borderRadius: radius
    }

    if (branding.hasLogo && branding.logoUrl) {
        return (
            <Image
                src={branding.logoUrl}
                alt={`${branding.appName} logo`}
                style={sharedStyle}
                fit="cover"
            />
        )
    }

    return (
        <div
            style={{
                ...sharedStyle,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: `linear-gradient(135deg, ${branding.primaryColor}, ${branding.secondaryColor})`,
                color: '#ffffff',
                boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.2)'
            }}
        >
            <Text
                fw={700}
                c="white"
                style={{ fontSize: `${Math.max(14, Math.floor(size / 2.4))}px`, lineHeight: 1 }}
            >
                {getBrandInitial(branding.appName)}
            </Text>
        </div>
    )
}
