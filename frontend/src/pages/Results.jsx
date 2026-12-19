import PagePlaceholder from '../components/PagePlaceholder.jsx'

export default function Results() {
  return (
    <PagePlaceholder
      title="Results"
      reqs="FR-20 to FR-23"
      owner="A"
      todo={[
        'Transcript with fillers highlighted',
        'Delivery metrics beside guide ranges (labelled as guidance)',
        'Content scores with quoted evidence',
        'Charts: pace over time, eye contact over time, score summary',
        'Build against src/api/mock/answerResult.json until the backend is ready',
      ]}
    />
  )
}
