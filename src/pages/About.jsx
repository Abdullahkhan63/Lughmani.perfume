import React from 'react';

export default function About() {
  return (
    <div className="about-page">
      <div className="container">
        <div className="about-hero">
          <h1>
            The Art of <br />
            <span className="gold">Fine Perfumery</span>
          </h1>
          <p>
            Since our inception, Lughmani Perfumes has been dedicated to the pursuit of olfactory perfection. 
            We blend ancient traditions of Arabian perfumery with modern sensibilities to create 
            fragrances that are timeless, luxurious, and unmistakably unique.
          </p>
        </div>

        <div className="about-grid">
          <div className="about-card">
            <div className="about-card-icon">👑</div>
            <h3>Premium Ingredients</h3>
            <p>
              We source the rarest and finest ingredients from around the world, 
              from authentic aged Indian Oud to pristine Bulgarian Roses.
            </p>
          </div>
          <div className="about-card">
            <div className="about-card-icon">✨</div>
            <h3>Master Craftsmanship</h3>
            <p>
              Our master perfumers spend years developing each scent, ensuring perfect 
              balance, projection, and exceptional longevity.
            </p>
          </div>
          <div className="about-card">
            <div className="about-card-icon">🏺</div>
            <h3>Heritage & Tradition</h3>
            <p>
              Rooted in centuries-old traditions of Eastern perfumery, our attars and 
              oud blends are crafted using authentic, time-honored techniques.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
