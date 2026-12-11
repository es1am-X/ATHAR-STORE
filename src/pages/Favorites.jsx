import { useCatalog } from '../lib/catalog'
import { useCart } from '../lib/cart'
import { Grid } from '../components/ProductCard'
export default function Favorites() {
  const { products } = useCatalog(); const { favs } = useCart()
  return <main className="wrap"><section><h2>المفضلة</h2><Grid list={products.filter(p => favs.includes(p.id))} empty="لا توجد منتجات في المفضلة." /></section></main>
}
