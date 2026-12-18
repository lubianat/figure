# OME figure — prototype fork

**Live:** [tiago.bio.br/figure](https://tiago.bio.br/figure/)

This is an experimental fork of [ome/figure](https://github.com/ome/figure), used to try out
agent-driven development: most of the code on the `biad-integration` branch was written by
Claude Code (Anthropic's coding agent), with a person directing, testing and reviewing.
It is not meant to be merged upstream. Ideas that prove useful can be proposed to OME separately.

For the real tool, use [ome.github.io/figure](https://ome.github.io/figure/).

## What it adds

- **OME-Zarr from public archives.** Open an image with `?image=<zarr url>`. For BioImage Archive
  images, study, license, organism and the file-list row come from the BIA API. For any image in the
  [BioSTAC](https://github.com/lubianat/BioSTAC) catalog (IDR, BIA, SSBD, JAX, …), the same come from
  one Parquet index, read with a few HTTP range requests.
- **Z projections** (max, mean, sum) of OME-Zarr volumes, and an auto-contrast button per channel.
- **Progressive loading.** Panels fill in chunk by chunk, as in Vizarr. Failed loads say so.
- **Web images** next to the microscopy: Wikimedia Commons and iNaturalist photos, with their credit
  and license, and an "Image sources" list for the legend.
- **Panel groups**, with their own labels.
- **Draft RFC-7 channel metadata** (unstable): channel names, true-color RGB and biochemical metadata from the
  [rfc7-example](https://github.com/lubianat/rfc7-example) files.
- **Expansion microscopy:** an expansion factor adds a second scalebar for the pre-expansion size.
- **Export in the browser** to PDF, PNG and TIFF (from [ome/figure#12](https://github.com/ome/figure/pull/12)),
  and a prefilled Wikimedia Commons upload for openly licensed BIA panels.

Details and history: [CHANGELOG.md](CHANGELOG.md).

## Build and deploy

The app depends on a fork of [ome-zarr.js](https://github.com/lubianat/ome-zarr.js), checked out next
to this repository as `../ome-zarr.js` (branch `stop-hardcoding-axis-names`).

```
npm install
npm run dev                  # http://localhost:8080
```

Pushing a `proto/*` tag deploys: `.github/workflows/prototype-pages.yml` clones and builds the
ome-zarr.js fork at a pinned commit, builds the app with base `/figure/`, and publishes it to the
`gh-pages` branch. GitHub Pages serves that at `lubianat.github.io/figure`, which redirects to
`tiago.bio.br/figure`.

---

*Upstream README below.*


# OME figure

OME figure is a web app for creating publication figures from microscopy images.

As a standalone tool, available at [ome.github.io/figure/](https://ome.github.io/figure/) it uses [OME-Zarr](https://ngff.openmicroscopy.org/) images, which can be hosted locally or publicly available at any remote URL.

The app is also packaged as an OMERO.web plugin: [omero-figure](https://github.com/ome/omero-figure/), where this `figure` app was originally developed.


# Usage

The workflow for creating figures can be summarised as follows:

 - Your OME-Zarr images need to be hosted at a URL that OME figure can access. If your images are on your local machine, we suggest that you use [FileGlancer](https://github.com/JaneliaSciComp/fileglancer) to serve them. You can use the `Copy` button to get a URL that can be used in OME figure.

 - Create a new figure at [ome.github.io/figure/](https://ome.github.io/figure/), then `Add Images` and paste in the URL to your OME-Zarr image(s).

 - Edit your figure. All the features are the same as OMERO.figure and you can find several useful [OMERO.figure tutorials on YouTube](https://www.youtube.com/results?search_query=OMERO.figure).

 - Save your figure. This will allow you to download your figure as a `JSON` file. In the text below, this is called `downloaded_figure.json`.

 - You can open this figure to make further edits with the figure app `File > Open` dialog, and choosing your locally saved file.

 - Export your figure to PDF or TIFF. See the OMERO.figure instructions [Run Figure export locally](https://github.com/ome/omero-figure/#run-figure-export-locally) if you wish to export your local `downloaded_figure.json` to PDF or TIFF.


## Sharing your figures publicly

If you wish to share your figures publicly (and your OME-Zarr images are already public) then you need to host your `downloaded_figure.json` somewhere.
For GitHub users, you can use [gist.github.com](https://gist.github.com/) to create
a public gist, with a chosen filename. Once created, e.g. [ngff_images_figure.json](https://gist.github.com/will-moore/75a7f0de5be0f7b4202d5f0229cadcc9) you can click the `Raw` link to see the original file, then copy this URL from the browser.

In the OME figure app, `File > Open` dialog, paste in this URL and click `Open`.
The app will load the figure and the URL will show `?file=[YOUR URL]`.
You can share the complete figure URL, for example https://ome.github.io/figure/?file=https://gist.githubusercontent.com/will-moore/75a7f0de5be0f7b4202d5f0229cadcc9/raw/ngff_images_figure.json 

## figure JSON format

The format of the JSON data that is used to store OME figure files is described in the [OMERO.figure docs](https://github.com/ome/omero-figure/blob/master/docs/figure_file_format.rst#json-format). To date, this has been designed to serve as an internal
figure storage format, rather than a formal specification for external tools to write. The figure app is designed to support
all past versions of the format and current versions will continue to be supported in the future.

# Development

We use [vite.js](https://vitejs.dev/) to build and serve the app during development.

Install Node from https://nodejs.org, then:

```
    $ cd figure
    $ npm install
    $ npm run dev     # or npm run start
```

The app will run as a standalone app that can load OME-Zarr images.

The figure app contains some OMERO-specific funtionality that is disabled
by a global variable `APP_SERVED_BY_OMERO` which is `false` in the standalone app.

This is used to determine the behaviour of various features such as File Open/Save
and the figure Export dialog.

You if you create a `.env.local` file at `figure/src/.env.local` with the line:

```
    VITE_APP_SERVED_BY_OMERO=true
```

then the app will set `window.APP_SERVED_BY_OMERO` to `true`, allowing you to
load images and figures from the `BASE_OMEROWEB_URL` which is `localhost:4080`.

If you are editing the Shape-Editor code, you can view the test page at
http://localhost:8080/shapeEditorTest.html


## Deploying the app to GitHub pages

The standalone app is deployed to GitHub pages at https://ome.github.io/figure/ via a GitHub action defined in ``.github/workflows/pages.yml`` which acts on push to the `master` branch.
The action then builds the app and pushes the built files to the `gh-pages` branch.

To deploy the app from your own fork, you can push to your own `master` branch and
set up GitHub pages to deploy from the root of your `gh-pages` branch.


# License

figure is currently licensed under the AGPL.

# Copyright

2016-2026, The Open Microscopy Environment
