// The band at the top of a card (.page-card) with its title. Edit mode and the picture of a room have
// bands of their own: EditMode.jsx and CategoryHeading.jsx.

// ref: for a part that moves the focus to the title. id: names the section around it. beside: what stands
// at the end of the band, such as a button, or nothing.
export default function CardHeading({ ref, id, beside, children }) {
  return (
    <div className="card-head">
      <h2 ref={ref} id={id} tabIndex={ref && -1} className="card-title">
        {children}
      </h2>
      {beside}
    </div>
  )
}
