# Supplemental building outlines

[extra-buildings.json](extra-buildings.json) and the map/<i>east_south</i>-roofs.json tiles contain modified [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), India, release 12 November 2026, quadkey 123301331. The source data is licensed by Microsoft under the [Community Data License Agreement – Permissive 2.0](https://cdla.dev/permissive-2-0/), reproduced below.

These are estimates extracted from aerial or satellite imagery. The observation dates vary. A roof may represent more than one building or a structure that has since changed. Unnamed detections have no shop identity. Zero height indicates an unknown height.

The selection uses [OpenStreetMap contributors' data](https://www.openstreetmap.org/copyright) for spatial exclusions. As with [the district map](DATA.md), the adapted database is available as [machine-readable JSON](extra-buildings.json) under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The Microsoft data retains the permissive terms below.

## Rebuilding

Download [the compressed GeoJSON Lines tile](https://bfppub.z5.web.core.windows.net/2026-11-12/global-buildings.geojsonl/RegionName=India/quadkey=123301331/part-00073-4b4e6876-7466-49a9-940f-834dab87ccde.c000.csv.gz) and save it as india.gz. Its SHA-256 is 3618bcca41cb190b649a8d510bf076ca053be0e83d713cb7003f2099385d4691. With Python 3.10+ and Shapely 2 installed, run `python scripts/supplement-buildings.py india.gz` from the repository root after building the city grid and detail layers in [DATA.md](DATA.md). The importer preserves the original 1.5 m building separation selection, then fills remaining gaps with a minimum 1 m setback from mapped buildings. Road and open-space buffers remain unchanged. The importer filters the complete 17.5 km grid at once to check for collisions across tile boundaries. The nine western tiles (east and south indices −1 through 1) share extra-buildings.json in city coordinates. The remaining 40 tiles use map/<i>east_south</i>-roofs.json in tile-local metres so a flight loads only nearby roofs.

The importer projects detections into local metres and simplifies their outlines. It retains valid roofs of at least 12 square metres and rejects overlaps with mapped buildings, streets, water, open space, sports courts, parking, fuel stations, metro tracks, custom monument areas and launch sites. Campus boundaries can contain buildings, so those boundaries are allowed. Duplicate detections are removed. Rendering uses the same tuple format as the primary building layer.

---

Community Data License Agreement - Permissive - Version 2.0

This is the Community Data License Agreement - Permissive, Version 2.0 (the "agreement"). Data Provider(s) and Data Recipient(s) agree as follows:

1. Provision of the Data

1.1. A Data Recipient may use, modify, and share the Data made available by Data Provider(s) under this agreement if that Data Recipient follows the terms of this agreement.

1.2. This agreement does not impose any restriction on a Data Recipient's use, modification, or sharing of any portions of the Data that are in the public domain or that may be used, modified, or shared under any other legal exception or limitation.

2. Conditions for Sharing Data

2.1. A Data Recipient may share Data, with or without modifications, so long as the Data Recipient makes available the text of this agreement with the shared Data.

3. No Restrictions on Results

3.1. This agreement does not impose any restriction or obligations with respect to the use, modification, or sharing of Results.

4. No Warranty; Limitation of Liability

4.1. All Data Recipients receive the Data subject to the following terms:

THE DATA IS PROVIDED ON AN "AS IS" BASIS, WITHOUT REPRESENTATIONS, WARRANTIES OR CONDITIONS OF ANY KIND, EITHER EXPRESS OR IMPLIED INCLUDING, WITHOUT LIMITATION, ANY WARRANTIES OR CONDITIONS OF TITLE, NON-INFRINGEMENT, MERCHANTABILITY OR FITNESS FOR A PARTICULAR PURPOSE.

NO DATA PROVIDER SHALL HAVE ANY LIABILITY FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING WITHOUT LIMITATION LOST PROFITS), HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE DATA OR RESULTS, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.

5. Definitions

5.1. "Data" means the material received by a Data Recipient under this agreement.

5.2. "Data Provider" means any person who is the source of Data provided under this agreement and in reliance on a Data Recipient's agreement to its terms.

5.3. "Data Recipient" means any person who receives Data directly or indirectly from a Data Provider and agrees to the terms of this agreement.

5.4. "Results" means any outcome obtained by computational analysis of Data, including for example machine learning models and models' insights.
