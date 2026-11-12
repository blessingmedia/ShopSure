import { useCatalog } from "../studio/CatalogProvider";
import useScreenState from '../hooks/useScreenState';
﻿import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Image as ImageIcon, X } from "lucide-react";

import { emptyFilters, filterCatalog } from "../domain/discovery";
import { matchImage, validateImageFile } from "../services/browserImages";
import ProductCard from "../components/ProductCard";
import ProductImage from "../components/ProductImage";
import CatalogFilters from "../components/CatalogFilters";
export default function VisualSearchScreen({
  onBack,
  onOpen,
  onAdd,
  favorites,
  onFavorite,
}) {
  const { products } = useCatalog();
  const gallery = useRef(null),
    camera = useRef(null),
    controller = useRef(null),
    [queryFile,setQueryFile]=useScreenState('visual-file',null),
    [preview,setPreview]=useState(''),
    [results, setResults] = useScreenState('visual-results',null),
    [error, setError] = useState(""),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(0),
    [filters, setFilters] = useState({ ...emptyFilters });
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(()=>{if(!queryFile){setPreview('');return}const url=URL.createObjectURL(queryFile);setPreview(url);return()=>URL.revokeObjectURL(url)},[queryFile]);
  const clear = () => {
    controller.current?.abort();
    setQueryFile(null);
    setResults(null);
    setError("");
    setStatus("");
    setBusy(false);
    setProgress(0);
  };
  const choose = async (event) => {
    const input = event.target,
      file = input.files?.[0];
    input.value = "";
    if (!file) return;
    controller.current?.abort();
    const task = new AbortController();
    controller.current = task;
    try {
      validateImageFile(file);
      setQueryFile(file);
      setResults(null);
      setError("");
      setBusy(true);
      setProgress(0);
      setStatus("Reading photo and comparing catalog images…");
      const ranked = await matchImage(file, {
        signal: task.signal,
        onProgress: setProgress,
        catalog: products,
      });
      if (task.signal.aborted) return;
      setResults(ranked);
      setStatus(
        ranked.length
          ? "Matches ranked by visual features."
          : "No similar catalog images found.",
      );
    } catch (e) {
      if (e.name !== "AbortError") {
        setError(e.message);
        setStatus("");
      }
    } finally {
      if (!task.signal.aborted) setBusy(false);
    }
  };
  const rankedProducts = (results || [])
      .map((r) => products.find((p) => p.id === r.id))
      .filter(Boolean),
    filtered = filterCatalog(rankedProducts, filters);
  return (
    <div className="workflow">
      <header>
        <button onClick={onBack} aria-label="Back">
          <ArrowLeft size={21} />
        </button>
        <h1>Visual search</h1>
      </header>
      <div className="workflow-body scroll-area">
        <p className="visual-explanation">
          Find similar colors, textures and shapes in our catalog. This local
          image-feature search does not recognize brands or guarantee the same
          product.
        </p>
        <p className="privacy-caption">
          Your photo stays on this device. Nothing is uploaded or saved to disk. Your selection stays in memory until cleared or the page closes.
        </p>
        <input
          ref={gallery}
          type="file" hidden
          className="sr-only"
          accept="image/jpeg,image/png,image/webp,image/avif"
          aria-label="Choose image from gallery"
          onChange={choose}
          onCancel={() =>
            setStatus("No image selected. Choose another photo when ready.")
          }
        />
        <input
          ref={camera}
          type="file" hidden
          className="sr-only"
          accept="image/*"
          capture="environment"
          aria-label="Take photo"
          onChange={choose}
          onCancel={() =>
            setStatus(
              "Camera capture cancelled. You can choose an image from the gallery.",
            )
          }
        />
        <div className="visual-entry">
          <button
            className="secondary"
            onClick={() => gallery.current?.click()}
          >
            <ImageIcon size={20} />
            {preview ? "Replace image" : "Choose image from gallery"}
          </button>
          <button className="secondary" onClick={() => camera.current?.click()}>
            <Camera size={20} />
            Take photo
          </button>
        </div>
        <p className="privacy-caption">
          JPEG, PNG, WebP or AVIF · up to 10 MB. Mobile capture opens your
          camera when supported. Desktop or camera unavailable? Choose a file
          instead. If permission is denied, use the gallery option.
        </p>
        {preview && (
          <div className="visual-preview">
            <ProductImage
              src={preview}
              alt="Your selected search image"
              loading="eager"
            />
            <button onClick={clear} aria-label="Clear selected image">
              <X size={20} />
            </button>
          </div>
        )}
        {busy && (
          <div role="status" aria-live="polite" className="visual-progress">
            <p>{status}</p>
            <progress
              aria-label="Catalog comparison progress"
              max="1"
              value={progress}
            />
            <span>
              {Math.round(progress * 100)}% of catalog descriptors ready
            </span>
            <button className="secondary" onClick={clear}>
              Cancel search
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {results && !busy && (
          <>
            <h2>
              {results.length ? "Closest visual matches" : "No visual match"}
            </h2>
            <p className="privacy-caption">
              {results.length
                ? "Ranked using color, texture and foreground layout. Similar colors can still represent different products."
                : "Try a clear, well-lit photo with the fashion item filling most of the frame. Blank images and images without useful detail are not matched."}
            </p>
            <CatalogFilters
              items={rankedProducts}
              filters={filters}
              onChange={setFilters}
              category={filters.category}
              count={filtered.length}
              allowCategory
              featuredLabel="Closest visual features"
            />
            {filtered.length ? (
              <div className="grid grid-cols-2 gap-3" data-visual-results>
                {filtered.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    favorite={favorites.includes(p.id)}
                    onFavorite={onFavorite}
                    onOpen={onOpen}
                    onAdd={onAdd}
                  />
                ))}
              </div>
            ) : results.length ? (
              <p className="empty">
                No visual matches meet these filters. Clear filters to see your
                results.
              </p>
            ) : null}
            <button className="secondary" onClick={clear}>
              Clear photo and results
            </button>
          </>
        )}
        <button className="secondary" onClick={onBack}>
          Return to browsing
        </button>
      </div>
    </div>
  );
}
