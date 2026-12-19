/**
 * dsh-tip-jar ships the embed component without TypeScript declarations.
 * The field names below mirror the component's public props; keeping this local
 * prevents depending on the package's internal implementation files.
 */
declare module 'dsh-tip-jar/embed' {
  import type * as React from 'react'

  export interface TipJarEmbedProps {
    ctx: unknown
    pluginId: string
  }

  export const TipJarEmbed: React.ComponentType<TipJarEmbedProps>
}
