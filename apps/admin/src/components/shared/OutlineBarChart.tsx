import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const LINE = 'var(--u-muted)'
// the bars and the band under the pointer: variables of the theme (`index.css`)
const BAR_LINE = 'var(--bar-line)'
const CURSOR_LINE = 'var(--bar-cursor-line)'
const CRISP = 'crispEdges'

interface OutlineBarChartProps {
  data: Array<Record<string, string | number>>
  /** The key of the name of each bar (the horizontal axis). */
  categoryKey: string
  /** The key of the value of each bar. */
  valueKey: string
  height?: number
}

/**
 * The chart of the panel: bars in outline only, 1 px (near the colour of the text in the
 * light theme, the muted one in the dark), square corners, the two axes in the muted
 * text, no grid, no legend and no motion. Under the pointer, the band of the column, with
 * a line in the dark theme. Every colour is a token.
 *
 * The drawing is for the eye and for the pointer: it is out of the accessibility tree and
 * out of the Tab (the accessibility layer of the library is off). Who reads with a screen
 * reader gets the same data as a list, each name with its value, out of view, before the
 * drawing.
 *
 * The library places the bars at fractional coordinates: `crispEdges` keeps the 1 px line
 * on whole pixels, so it holds its contrast.
 */
export function OutlineBarChart({
  data,
  categoryKey,
  valueKey,
  height = 220,
}: OutlineBarChartProps) {
  return (
    <>
      <ul className="sr-only">
        {data.map((item) => (
          <li key={item[categoryKey]}>{`${item[categoryKey]}: ${item[valueKey]}`}</li>
        ))}
      </ul>
      <div aria-hidden="true" className="tabular-nums">
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} accessibilityLayer={false}>
            <XAxis
              dataKey={categoryKey}
              stroke={LINE}
              fontSize={14}
              axisLine={{ shapeRendering: CRISP }}
              tickLine={{ shapeRendering: CRISP }}
            />
            <YAxis
              stroke={LINE}
              fontSize={14}
              axisLine={{ shapeRendering: CRISP }}
              tickLine={{ shapeRendering: CRISP }}
            />
            <Tooltip
              isAnimationActive={false}
              cursor={{
                fill: 'var(--u-hover)',
                stroke: CURSOR_LINE,
                strokeWidth: 1,
                // the sides on whole pixels too, as the bars (review of issue #98)
                shapeRendering: CRISP,
              }}
              contentStyle={{
                padding: '6px 12px',
                border: '1px solid var(--u-field)',
                borderRadius: 'var(--u-radius-control)',
                background: 'var(--u-sheet)',
                boxShadow: 'none',
                color: 'var(--u-text)',
                fontSize: 'var(--u-small-size)',
                lineHeight: 'var(--u-small-lh)',
              }}
              itemStyle={{ padding: 0, color: 'var(--u-text)' }}
            />
            <Bar
              dataKey={valueKey}
              fill="none"
              stroke={BAR_LINE}
              strokeWidth={1}
              shapeRendering={CRISP}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}
