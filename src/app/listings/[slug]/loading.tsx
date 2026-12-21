export default function ListingLoading() {
  return (
    <div className="listing-page">
      <div className="mp-loading-card" style={{ height: 18, width: 160, marginBottom: 24 }} />
      <div className="listing-grid">
        <div className="mp-loading-card" style={{ aspectRatio: "16 / 11", height: "auto" }} />
        <div className="listing-info">
          <div className="mp-loading-card" style={{ height: 34, width: "65%" }} />
          <div className="mp-loading-card" style={{ height: 16, width: "45%" }} />
          <div className="mp-loading-card" style={{ height: 28, width: "35%" }} />
          <div className="mp-loading-card" style={{ height: 110 }} />
          <div className="mp-loading-card" style={{ height: 44, width: "60%" }} />
        </div>
      </div>
    </div>
  );
}
