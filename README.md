# Fuel Ledger

Fuel Ledger is an Android and web app for recording authorized fuel-station sales and creating receipts from those saved transactions. Android stores records in SQLite; the web app stores them in the current browser.

## Features

- Record fuel type, litres, unit price, tax amount, payment method, pump, vehicle, and optional customer name.
- Calculate sale totals from litres, price per litre, and entered tax; save each invoice with a unique random 4–8 digit number and selectable sale date and time.
- Configure station name, address, phone, tax ID, and currency code.
- Save fuel-provider logos in a dedicated library and select one for the receipt header.
- Save bank logos in a separate library and select them to print upright down both edges of the 76 mm receipt.
- Choose fuel types from a dropdown, with a custom option for other fuels.
- Search and reopen all saved receipts.
- Print a receipt or share it as a PDF.

## Run

Install dependencies, then start Expo:

```sh
npm install
npm start
```

Open the project on an Android device with Expo Go, or run `npm run android` when Android Studio and the Android SDK are installed. Run `npm run web` to use the browser version. Run `npm run build:web` to export the static website to `dist` for deployment.

Before recording sales, open **Station** and enter the station details and the correct three-letter currency code. Enter the tax amount supplied by your sales system; the app adds it to the fuel subtotal and does not calculate tax rules.

## Notes

- Data is stored on the current device; there is no cloud sync, user login, or automatic backup.
- Web data stays in that browser and does not sync to Android or another device.
- Receipts use an original generic template and reflect the transaction and station details recorded in the app. Confirm local receipt and tax requirements before using them as official documents.
- The uploaded station logo is a current setting and is used when displaying or printing saved receipts.
- A Java/Android SDK installation is required to build a standalone Android package locally.
